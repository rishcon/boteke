from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import decrypt_token
from app.models.bot import Bot
from app.services.legacy_runtime import handle_admin_command, handle_legacy_callback, send_main_menu
from app.services.scenario_graph import graph_maps, reply_keyboard_target
from app.services.scenario_runtime import complete_graph_form, get_published_graph, get_session, remember_edge_choice, run_graph
from app.services.telegram import answer_callback, send_message

router = APIRouter()


@router.post("/{secret}")
async def handle_webhook(secret: str, request: Request, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Bot).where(Bot.webhook_secret == secret, Bot.is_active == True))
    bot = result.scalar_one_or_none()
    if not bot:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Bot not found")

    token = decrypt_token(bot.telegram_token_encrypted)
    update = await request.json()
    graph = await get_published_graph(bot.id, db)

    if "callback_query" in update:
        cq = update["callback_query"]
        chat_id = cq["message"]["chat"]["id"]
        tg_user = cq["from"]
        data = cq.get("data", "")
        await answer_callback(token, cq["id"])
        if graph and data.startswith("graph:"):
            nodes, edges = graph
            _, _, edge_by_id = graph_maps(nodes, edges)
            edge = edge_by_id.get(data.split("graph:", 1)[1])
            if edge:
                session = await get_session(bot.id, tg_user["id"], db)
                await remember_edge_choice(session, edge, db)
                await run_graph(token, chat_id, tg_user, bot, db, session, nodes, edges, edge.get("target"))
            return {"ok": True}
        await handle_legacy_callback(token, chat_id, tg_user, data, bot, db)
        return {"ok": True}

    if "message" not in update:
        return {"ok": True}

    msg = update["message"]
    chat_id = msg["chat"]["id"]
    tg_user = msg.get("from", {})
    text = msg.get("text", "").strip()
    user_id = tg_user.get("id")
    if not user_id:
        return {"ok": True}

    if await handle_admin_command(token, chat_id, tg_user, text, bot, db):
        return {"ok": True}

    session = await get_session(bot.id, user_id, db)
    if text == "/start":
        session.current_node_id = None
        session.current_form_id = None
        session.current_step = 0
        session.answers_json = {}
        await db.commit()
        if graph:
            nodes, edges = graph
            await run_graph(token, chat_id, tg_user, bot, db, session, nodes, edges)
        else:
            await send_main_menu(token, chat_id, bot, db)
        return {"ok": True}

    if graph and session.current_node_id:
        nodes, edges = graph
        node_by_id, outgoing, _ = graph_maps(nodes, edges)
        current_node = node_by_id.get(session.current_node_id)
        if current_node and current_node.get("type") == "reply_keyboard":
            current_edges = outgoing.get(session.current_node_id, [])
            target = reply_keyboard_target(current_edges, text)
            if target:
                selected_edge = next((edge for edge in current_edges if edge.get("target") == target), None)
                await remember_edge_choice(session, selected_edge, db)
                await run_graph(token, chat_id, tg_user, bot, db, session, nodes, edges, target)
                return {"ok": True}
            await send_message(token, chat_id, "Выберите одну из кнопок нижнего меню.")
            return {"ok": True}
        if await complete_graph_form(token, chat_id, tg_user, bot, db, session, text, nodes, edges):
            return {"ok": True}

    if graph:
        await send_message(token, chat_id, "Нажмите /start, чтобы открыть меню.")
    else:
        await send_main_menu(token, chat_id, bot, db)
    return {"ok": True}


