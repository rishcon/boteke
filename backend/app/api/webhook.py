import asyncio

import httpx
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.core.security import decrypt_token
from app.models.admin import AdminConnectCode, BotAdmin
from app.models.bot import Bot
from app.models.button import BotButton
from app.models.form import Form
from app.models.lead import Lead
from app.models.scenario import BotScenario
from app.models.session import BotSession

router = APIRouter()


async def _telegram_post(token: str, method: str, payload: dict):
    async with httpx.AsyncClient() as client:
        await client.post(f"https://api.telegram.org/bot{token}/{method}", json=payload)


async def _send_message(token: str, chat_id: int, text: str, reply_markup: dict | None = None):
    payload = {"chat_id": chat_id, "text": text or " ", "parse_mode": "HTML"}
    if reply_markup:
        payload["reply_markup"] = reply_markup
    await _telegram_post(token, "sendMessage", payload)


async def _send_photo(token: str, chat_id: int, photo: str, caption: str | None = None, reply_markup: dict | None = None):
    payload = {"chat_id": chat_id, "photo": photo, "parse_mode": "HTML"}
    if caption:
        payload["caption"] = caption
    if reply_markup:
        payload["reply_markup"] = reply_markup
    await _telegram_post(token, "sendPhoto", payload)


async def _send_document(token: str, chat_id: int, document: str, caption: str | None = None):
    payload = {"chat_id": chat_id, "document": document, "parse_mode": "HTML"}
    if caption:
        payload["caption"] = caption
    await _telegram_post(token, "sendDocument", payload)


async def _answer_callback(token: str, callback_query_id: str):
    await _telegram_post(token, "answerCallbackQuery", {"callback_query_id": callback_query_id})


async def _get_session(bot_id: int, telegram_user_id: int, db: AsyncSession) -> BotSession:
    result = await db.execute(
        select(BotSession).where(BotSession.bot_id == bot_id, BotSession.telegram_user_id == telegram_user_id)
    )
    session = result.scalar_one_or_none()
    if not session:
        session = BotSession(bot_id=bot_id, telegram_user_id=telegram_user_id, answers_json={})
        db.add(session)
        await db.flush()
    return session


async def _get_published_graph(bot_id: int, db: AsyncSession) -> tuple[list[dict], list[dict]] | None:
    result = await db.execute(select(BotScenario).where(BotScenario.bot_id == bot_id))
    scenario = result.scalar_one_or_none()
    if not scenario or not scenario.published_nodes_json:
        return None
    return scenario.published_nodes_json or [], scenario.published_edges_json or []


def _graph_maps(nodes: list[dict], edges: list[dict]):
    node_by_id = {node["id"]: node for node in nodes if node.get("id")}
    outgoing: dict[str, list[dict]] = {}
    edge_by_id = {}
    for edge in edges:
        if edge.get("id"):
            edge_by_id[edge["id"]] = edge
        outgoing.setdefault(edge.get("source"), []).append(edge)
    return node_by_id, outgoing, edge_by_id


def _edge_label(edge: dict) -> str:
    return str(edge.get("label") or (edge.get("data") or {}).get("label") or "Далее")


def _edge_row(edge: dict) -> int:
    try:
        return int((edge.get("data") or {}).get("row") or 0)
    except (TypeError, ValueError):
        return 0


def _edge_order(edge: dict) -> int:
    try:
        return int((edge.get("data") or {}).get("order") or 0)
    except (TypeError, ValueError):
        return 0


def _first_target(outgoing: dict[str, list[dict]], node_id: str) -> str | None:
    edges = outgoing.get(node_id) or []
    return edges[0].get("target") if edges else None


def _menu_keyboard(node_edges: list[dict]) -> dict | None:
    rows: dict[int, list[dict]] = {}
    for edge in sorted(node_edges, key=lambda item: (_edge_row(item), _edge_order(item))):
        if edge.get("id") and edge.get("target"):
            rows.setdefault(_edge_row(edge), []).append({"text": _edge_label(edge), "callback_data": f"graph:{edge['id']}"})
    keyboard = [rows[index] for index in sorted(rows)]
    return {"inline_keyboard": keyboard} if keyboard else None


def _reply_keyboard(node_edges: list[dict], persistent: bool = True) -> dict | None:
    rows: dict[int, list[dict]] = {}
    for edge in sorted(node_edges, key=lambda item: (_edge_row(item), _edge_order(item))):
        if edge.get("target"):
            rows.setdefault(_edge_row(edge), []).append({"text": _edge_label(edge)})
    keyboard = [rows[index] for index in sorted(rows)]
    if not keyboard:
        return None
    return {
        "keyboard": keyboard,
        "resize_keyboard": True,
        "one_time_keyboard": not persistent,
        "is_persistent": persistent,
    }


def _reply_keyboard_target(node_edges: list[dict], text: str) -> str | None:
    normalized_text = str(text or "").strip().casefold()
    for edge in node_edges:
        if _edge_label(edge).strip().casefold() == normalized_text:
            return edge.get("target")
    return None


def _condition_target(outgoing: dict[str, list[dict]], node_id: str, session: BotSession) -> str | None:
    answers = dict(session.answers_json or {})
    last_answer = str(next(reversed(answers.values()), "") if answers else "").strip().lower()
    fallback = None
    for edge in outgoing.get(node_id, []):
        data = edge.get("data") or {}
        value = str(data.get("condition_value") or "").strip().lower()
        if data.get("default"):
            fallback = edge.get("target")
        elif value and value in last_answer:
            return edge.get("target")
    return fallback or _first_target(outgoing, node_id)


async def _notify_admins(token: str, bot: Bot, form: Form, lead: Lead, db: AsyncSession):
    admins_result = await db.execute(select(BotAdmin).where(BotAdmin.bot_id == bot.id, BotAdmin.is_active == True))
    admins = admins_result.scalars().all()
    if not admins:
        return
    answers_text = "\n".join(f"<b>{q}</b>: {a}" for q, a in lead.answers_json.items())
    notification = (
        f"<b>Новая заявка</b>\n"
        f"<b>Бот:</b> {bot.name}\n"
        f"<b>Форма:</b> {form.title}\n"
        f"<b>Клиент:</b> {lead.telegram_first_name or ''} "
        f"{'@' + lead.telegram_username if lead.telegram_username else ''}\n\n"
        f"{answers_text}"
    )
    for admin in admins:
        await _send_message(token, admin.telegram_user_id, notification)


async def _run_graph(
    token: str,
    chat_id: int,
    tg_user: dict,
    bot: Bot,
    db: AsyncSession,
    session: BotSession,
    nodes: list[dict],
    edges: list[dict],
    start_node_id: str | None = None,
):
    node_by_id, outgoing, _ = _graph_maps(nodes, edges)
    current_id = start_node_id
    if not current_id:
        start = next((node for node in nodes if node.get("type") == "start"), None)
        current_id = start.get("id") if start else None

    steps = 0
    while current_id and steps < 60:
        steps += 1
        node = node_by_id.get(current_id)
        if not node:
            break

        node_type = node.get("type")
        data = node.get("data") or {}
        session.current_node_id = current_id
        session.current_form_id = None
        await db.commit()

        if node_type == "start":
            current_id = _first_target(outgoing, current_id)
            continue

        if node_type == "text":
            await _send_message(token, chat_id, str(data.get("text") or ""))
            current_id = _first_target(outgoing, current_id)
            continue

        if node_type == "link":
            markup = {"inline_keyboard": [[{"text": data.get("button_text") or "Открыть", "url": str(data.get("url") or "")}]]}
            await _send_message(token, chat_id, str(data.get("text") or "Откройте ссылку:"), markup)
            current_id = _first_target(outgoing, current_id)
            continue

        if node_type == "photo":
            await _send_photo(token, chat_id, str(data.get("url") or ""), str(data.get("caption") or "") or None)
            current_id = _first_target(outgoing, current_id)
            continue

        if node_type == "file":
            await _send_document(token, chat_id, str(data.get("url") or ""), str(data.get("caption") or "") or None)
            current_id = _first_target(outgoing, current_id)
            continue

        if node_type == "card":
            title = str(data.get("title") or "Карточка")
            body = str(data.get("text") or "")
            price = str(data.get("price") or "")
            caption = "\n".join(part for part in [f"<b>{title}</b>", body, price] if part)
            node_edges = outgoing.get(current_id) or []
            markup = _menu_keyboard(node_edges)
            if data.get("image_url"):
                await _send_photo(token, chat_id, str(data.get("image_url")), caption, markup)
            else:
                await _send_message(token, chat_id, caption, markup)
            if node_edges:
                session.current_node_id = current_id
                await db.commit()
                return
            current_id = _first_target(outgoing, current_id)
            continue

        if node_type == "delay":
            seconds = min(max(int(data.get("seconds") or 1), 0), 30)
            if seconds:
                await asyncio.sleep(seconds)
            current_id = _first_target(outgoing, current_id)
            continue

        if node_type == "condition":
            current_id = _condition_target(outgoing, current_id, session)
            continue

        if node_type in {"buttons", "menu"}:
            node_edges = outgoing.get(current_id) or []
            await _send_message(token, chat_id, str(data.get("text") or data.get("title") or "Выберите действие:"), _menu_keyboard(node_edges))
            session.current_node_id = current_id
            await db.commit()
            return

        if node_type == "reply_keyboard":
            node_edges = outgoing.get(current_id) or []
            await _send_message(
                token,
                chat_id,
                str(data.get("text") or data.get("title") or "Выберите действие:"),
                _reply_keyboard(node_edges, bool(data.get("persistent", True))),
            )
            session.current_node_id = current_id
            await db.commit()
            return

        if node_type == "form":
            form_result = await db.execute(
                select(Form).options(selectinload(Form.questions)).where(Form.id == data.get("form_id"), Form.bot_id == bot.id)
            )
            form = form_result.scalar_one_or_none()
            if not form or not form.questions:
                await _send_message(token, chat_id, "Форма не настроена.")
                return
            questions = sorted(form.questions, key=lambda q: q.sort_order)
            session.current_node_id = current_id
            session.current_form_id = form.id
            session.current_step = 0
            session.answers_json = {}
            await db.commit()
            if form.intro_message:
                await _send_message(token, chat_id, form.intro_message)
            await _send_message(token, chat_id, questions[0].question_text)
            return

        if node_type == "end":
            session.current_node_id = None
            session.current_form_id = None
            session.current_step = 0
            session.answers_json = {}
            await db.commit()
            return

        current_id = _first_target(outgoing, current_id)


async def _complete_graph_form(
    token: str,
    chat_id: int,
    tg_user: dict,
    bot: Bot,
    db: AsyncSession,
    session: BotSession,
    text: str,
    nodes: list[dict],
    edges: list[dict],
):
    if not session.current_form_id:
        return False

    form_result = await db.execute(
        select(Form).options(selectinload(Form.questions)).where(Form.id == session.current_form_id, Form.bot_id == bot.id)
    )
    form = form_result.scalar_one_or_none()
    if not form or not form.questions:
        session.current_form_id = None
        await db.commit()
        return False

    questions = sorted(form.questions, key=lambda q: q.sort_order)
    current_q = questions[session.current_step]
    answers = dict(session.answers_json or {})
    answers[current_q.question_text] = text
    session.answers_json = answers
    session.current_step += 1
    await db.commit()

    if session.current_step < len(questions):
        await _send_message(token, chat_id, questions[session.current_step].question_text)
        return True

    lead = Lead(
        bot_id=bot.id,
        form_id=form.id,
        telegram_user_id=tg_user.get("id"),
        telegram_username=tg_user.get("username"),
        telegram_first_name=tg_user.get("first_name"),
        answers_json=session.answers_json,
        status="new",
    )
    db.add(lead)
    await db.commit()
    await db.refresh(lead)
    await _notify_admins(token, bot, form, lead, db)
    await _send_message(token, chat_id, form.success_message)

    finished_node_id = session.current_node_id
    session.current_form_id = None
    session.current_step = 0
    session.answers_json = {}
    await db.commit()

    _, outgoing, _ = _graph_maps(nodes, edges)
    next_node_id = _first_target(outgoing, finished_node_id)
    if next_node_id:
        await _run_graph(token, chat_id, tg_user, bot, db, session, nodes, edges, next_node_id)
    return True


async def _send_main_menu(token: str, chat_id: int, bot: Bot, db: AsyncSession):
    result = await db.execute(
        select(BotButton)
        .where(BotButton.bot_id == bot.id)
        .where(BotButton.is_active == True)
        .order_by(BotButton.row_index, BotButton.sort_order)
    )
    buttons = result.scalars().all()
    keyboard = [[{"text": btn.text, "callback_data": f"btn:{btn.id}"}] for btn in buttons]
    await _send_message(token, chat_id, bot.welcome_text or "Добро пожаловать! Выберите действие:", {"inline_keyboard": keyboard} if keyboard else None)


async def _handle_admin_command(token: str, chat_id: int, tg_user: dict, text: str, bot: Bot, db: AsyncSession) -> bool:
    if not text.startswith("/admin "):
        return False
    code_str = text.split("/admin ", 1)[1].strip()
    code_result = await db.execute(
        select(AdminConnectCode).where(
            AdminConnectCode.bot_id == bot.id,
            AdminConnectCode.code == code_str,
            AdminConnectCode.is_used == False,
        )
    )
    code_obj = code_result.scalar_one_or_none()
    if not code_obj:
        await _send_message(token, chat_id, "Код неверный или уже использован.")
        return True

    code_obj.is_used = True
    db.add(BotAdmin(bot_id=bot.id, telegram_user_id=tg_user["id"], name=tg_user.get("first_name")))
    await db.commit()
    await _send_message(token, chat_id, "Вы подключены как администратор. Теперь вы будете получать уведомления о новых заявках.")
    return True


async def _handle_legacy_callback(token: str, chat_id: int, tg_user: dict, data: str, bot: Bot, db: AsyncSession):
    if not data.startswith("btn:"):
        return
    button_id = int(data.split(":")[1])
    btn_result = await db.execute(select(BotButton).where(BotButton.id == button_id))
    button = btn_result.scalar_one_or_none()
    if not button or button.bot_id != bot.id:
        return

    if button.action_type == "show_text" and button.content:
        await _send_message(token, chat_id, button.content)
    elif button.action_type == "open_url" and button.url:
        await _send_message(token, chat_id, "Нажмите кнопку:", {"inline_keyboard": [[{"text": "Открыть ссылку", "url": button.url}]]})
    elif button.action_type == "back_to_menu":
        await _send_main_menu(token, chat_id, bot, db)


@router.post("/{secret}")
async def handle_webhook(secret: str, request: Request, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Bot).where(Bot.webhook_secret == secret, Bot.is_active == True))
    bot = result.scalar_one_or_none()
    if not bot:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Bot not found")

    token = decrypt_token(bot.telegram_token_encrypted)
    update = await request.json()
    graph = await _get_published_graph(bot.id, db)

    if "callback_query" in update:
        cq = update["callback_query"]
        chat_id = cq["message"]["chat"]["id"]
        tg_user = cq["from"]
        data = cq.get("data", "")
        await _answer_callback(token, cq["id"])
        if graph and data.startswith("graph:"):
            nodes, edges = graph
            _, _, edge_by_id = _graph_maps(nodes, edges)
            edge = edge_by_id.get(data.split("graph:", 1)[1])
            if edge:
                session = await _get_session(bot.id, tg_user["id"], db)
                await _run_graph(token, chat_id, tg_user, bot, db, session, nodes, edges, edge.get("target"))
            return {"ok": True}
        await _handle_legacy_callback(token, chat_id, tg_user, data, bot, db)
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

    if await _handle_admin_command(token, chat_id, tg_user, text, bot, db):
        return {"ok": True}

    session = await _get_session(bot.id, user_id, db)
    if text == "/start":
        session.current_node_id = None
        session.current_form_id = None
        session.current_step = 0
        session.answers_json = {}
        await db.commit()
        if graph:
            nodes, edges = graph
            await _run_graph(token, chat_id, tg_user, bot, db, session, nodes, edges)
        else:
            await _send_main_menu(token, chat_id, bot, db)
        return {"ok": True}

    if graph and session.current_node_id:
        nodes, edges = graph
        node_by_id, outgoing, _ = _graph_maps(nodes, edges)
        current_node = node_by_id.get(session.current_node_id)
        if current_node and current_node.get("type") == "reply_keyboard":
            target = _reply_keyboard_target(outgoing.get(session.current_node_id, []), text)
            if target:
                await _run_graph(token, chat_id, tg_user, bot, db, session, nodes, edges, target)
                return {"ok": True}
            await _send_message(token, chat_id, "Выберите одну из кнопок нижнего меню.")
            return {"ok": True}
        if await _complete_graph_form(token, chat_id, tg_user, bot, db, session, text, nodes, edges):
            return {"ok": True}

    if graph:
        await _send_message(token, chat_id, "Нажмите /start, чтобы открыть меню.")
    else:
        await _send_main_menu(token, chat_id, bot, db)
    return {"ok": True}
