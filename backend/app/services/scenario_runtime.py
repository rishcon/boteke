import asyncio

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.admin import BotAdmin
from app.models.bot import Bot
from app.models.form import Form
from app.models.lead import Lead
from app.models.scenario import BotScenario
from app.models.session import BotSession
from app.services.scenario_graph import condition_target, first_target, graph_maps, menu_keyboard, reply_keyboard
from app.services.telegram import send_document, send_message, send_photo


async def get_session(bot_id: int, telegram_user_id: int, db: AsyncSession) -> BotSession:
    result = await db.execute(
        select(BotSession).where(BotSession.bot_id == bot_id, BotSession.telegram_user_id == telegram_user_id)
    )
    session = result.scalar_one_or_none()
    if not session:
        session = BotSession(bot_id=bot_id, telegram_user_id=telegram_user_id, answers_json={})
        db.add(session)
        await db.flush()
    return session


async def get_published_graph(bot_id: int, db: AsyncSession) -> tuple[list[dict], list[dict]] | None:
    result = await db.execute(select(BotScenario).where(BotScenario.bot_id == bot_id))
    scenario = result.scalar_one_or_none()
    if not scenario or not scenario.published_nodes_json:
        return None
    return scenario.published_nodes_json or [], scenario.published_edges_json or []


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
        await send_message(token, admin.telegram_user_id, notification)


async def run_graph(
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
    node_by_id, outgoing, _ = graph_maps(nodes, edges)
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
            current_id = first_target(outgoing, current_id)
            continue

        if node_type == "text":
            await send_message(token, chat_id, str(data.get("text") or ""))
            current_id = first_target(outgoing, current_id)
            continue

        if node_type == "link":
            markup = {"inline_keyboard": [[{"text": data.get("button_text") or "Открыть", "url": str(data.get("url") or "")}]]}
            await send_message(token, chat_id, str(data.get("text") or "Откройте ссылку:"), markup)
            current_id = first_target(outgoing, current_id)
            continue

        if node_type == "photo":
            await send_photo(token, chat_id, str(data.get("url") or ""), str(data.get("caption") or "") or None)
            current_id = first_target(outgoing, current_id)
            continue

        if node_type == "file":
            await send_document(token, chat_id, str(data.get("url") or ""), str(data.get("caption") or "") or None)
            current_id = first_target(outgoing, current_id)
            continue

        if node_type == "card":
            title = str(data.get("title") or "Карточка")
            body = str(data.get("text") or "")
            price = str(data.get("price") or "")
            caption = "\n".join(part for part in [f"<b>{title}</b>", body, price] if part)
            node_edges = outgoing.get(current_id) or []
            markup = menu_keyboard(node_edges)
            if data.get("image_url"):
                await send_photo(token, chat_id, str(data.get("image_url")), caption, markup)
            else:
                await send_message(token, chat_id, caption, markup)
            if node_edges:
                session.current_node_id = current_id
                await db.commit()
                return
            current_id = first_target(outgoing, current_id)
            continue

        if node_type == "delay":
            seconds = min(max(int(data.get("seconds") or 1), 0), 30)
            if seconds:
                await asyncio.sleep(seconds)
            current_id = first_target(outgoing, current_id)
            continue

        if node_type == "condition":
            current_id = condition_target(outgoing, current_id, session)
            continue

        if node_type in {"buttons", "menu"}:
            node_edges = outgoing.get(current_id) or []
            await send_message(token, chat_id, str(data.get("text") or data.get("title") or "Выберите действие:"), menu_keyboard(node_edges))
            session.current_node_id = current_id
            await db.commit()
            return

        if node_type == "reply_keyboard":
            node_edges = outgoing.get(current_id) or []
            await send_message(
                token,
                chat_id,
                str(data.get("text") or data.get("title") or "Выберите действие:"),
                reply_keyboard(node_edges, bool(data.get("persistent", True))),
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
                await send_message(token, chat_id, "Форма не настроена.")
                return
            questions = sorted(form.questions, key=lambda q: q.sort_order)
            session.current_node_id = current_id
            session.current_form_id = form.id
            session.current_step = 0
            session.answers_json = {}
            await db.commit()
            if form.intro_message:
                await send_message(token, chat_id, form.intro_message)
            await send_message(token, chat_id, questions[0].question_text)
            return

        if node_type == "jump":
            target_id = data.get("target_node_id")
            current_id = target_id if target_id and target_id in node_by_id else None
            continue

        if node_type == "end":
            session.current_node_id = None
            session.current_form_id = None
            session.current_step = 0
            session.answers_json = {}
            await db.commit()
            return

        current_id = first_target(outgoing, current_id)


async def complete_graph_form(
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
        await send_message(token, chat_id, questions[session.current_step].question_text)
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
    await send_message(token, chat_id, form.success_message)

    finished_node_id = session.current_node_id
    session.current_form_id = None
    session.current_step = 0
    session.answers_json = {}
    await db.commit()

    _, outgoing, _ = graph_maps(nodes, edges)
    next_node_id = first_target(outgoing, finished_node_id)
    if next_node_id:
        await run_graph(token, chat_id, tg_user, bot, db, session, nodes, edges, next_node_id)
    return True
