import asyncio
import re

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.admin import BotAdmin
from app.models.bot import Bot
from app.models.form import Form
from app.models.lead import Lead
from app.models.scenario import BotScenario
from app.models.session import BotSession
from app.services.scenario_graph import condition_target, edge_label, first_target, graph_maps, menu_keyboard, reply_keyboard
from app.services.telegram import send_document, send_message, send_photo
from app.services.variables import answer_buckets, render_template


GENERIC_CHOICE_LABELS = {
    "далее", "назад", "вернуться", "главное меню", "меню", "записаться", "оставить заявку",
    "faq", "частые вопросы", "контакты", "связаться", "подробнее", "открыть",
}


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


def _remember_edge_choice(session: BotSession, label: str) -> None:
    value = str(label or "").strip()
    if not value or value.casefold() in GENERIC_CHOICE_LABELS:
        return
    answers, form_values = answer_buckets(session.answers_json or {})
    answers = dict(answers)
    form_values = dict(form_values)
    answers.setdefault("Выбранный раздел", value)
    form_values.setdefault("service", value)
    session.answers_json = {"answers": answers, "form": form_values}


async def remember_edge_choice(session: BotSession, edge: dict | None, db: AsyncSession) -> None:
    if not edge:
        return
    _remember_edge_choice(session, edge_label(edge))
    await db.commit()


async def get_published_graph(bot_id: int, db: AsyncSession) -> tuple[list[dict], list[dict]] | None:
    result = await db.execute(select(BotScenario).where(BotScenario.bot_id == bot_id))
    scenario = result.scalar_one_or_none()
    if not scenario or not scenario.published_nodes_json:
        return None
    return scenario.published_nodes_json or [], scenario.published_edges_json or []


def _question_options(question) -> list[str]:
    return [str(item).strip() for item in (question.options_json or []) if str(item).strip()]


def _question_keyboard(question) -> dict | None:
    options = _question_options(question)
    if question.question_type != "choice" or not options:
        return None
    return {
        "keyboard": [[{"text": option}] for option in options],
        "resize_keyboard": True,
        "one_time_keyboard": True,
    }


def _next_unanswered_index(questions: list, start_index: int, answers_json: dict) -> int | None:
    _, form_values = answer_buckets(answers_json or {})
    for index in range(max(start_index, 0), len(questions)):
        key = questions[index].variable_key
        if key and str(form_values.get(key) or "").strip():
            continue
        return index
    return None


def _validate_answer(question, text: str) -> str | None:
    value = str(text or "").strip()
    if question.required and not value:
        return "Ответ обязателен."
    if not value:
        return None
    if question.question_type == "email" and not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", value):
        return "Введите корректный email."
    if question.question_type == "phone" and not re.match(r"^\+?[0-9\s().-]{7,}$", value):
        return "Введите корректный телефон."
    if question.question_type == "number":
        try:
            float(value.replace(",", "."))
        except ValueError:
            return "Введите число."
    if question.question_type == "choice":
        options = _question_options(question)
        if options and value.casefold() not in {option.casefold() for option in options}:
            return "Выберите один из вариантов."
    return None


async def _notify_admins(token: str, bot: Bot, form: Form, lead: Lead, db: AsyncSession):
    admins_result = await db.execute(select(BotAdmin).where(BotAdmin.bot_id == bot.id, BotAdmin.is_active == True))
    admins = admins_result.scalars().all()
    if not admins:
        return
    answers, _ = answer_buckets(lead.answers_json)
    answers_text = "\n".join(f"<b>{q}</b>: {a}" for q, a in answers.items())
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
            welcome = str(render_template(data.get("welcome_text") or "", bot, tg_user, session.answers_json)).strip()
            if welcome:
                await send_message(token, chat_id, welcome)
            node_edges = outgoing.get(current_id) or []
            if len(node_edges) > 1:
                await send_message(token, chat_id, "Выберите раздел:", menu_keyboard(node_edges))
                session.current_node_id = current_id
                await db.commit()
                return
            current_id = first_target(outgoing, current_id)
            continue

        if node_type == "text":
            await send_message(token, chat_id, str(render_template(data.get("text") or "", bot, tg_user, session.answers_json)))
            current_id = first_target(outgoing, current_id)
            continue

        if node_type == "link":
            markup = {"inline_keyboard": [[{
                "text": render_template(data.get("button_text") or "Открыть", bot, tg_user, session.answers_json),
                "url": str(render_template(data.get("url") or "", bot, tg_user, session.answers_json)),
            }]]}
            await send_message(token, chat_id, str(render_template(data.get("text") or "Откройте ссылку:", bot, tg_user, session.answers_json)), markup)
            current_id = first_target(outgoing, current_id)
            continue

        if node_type == "photo":
            await send_photo(
                token,
                chat_id,
                str(render_template(data.get("url") or "", bot, tg_user, session.answers_json)),
                str(render_template(data.get("caption") or "", bot, tg_user, session.answers_json)) or None,
            )
            current_id = first_target(outgoing, current_id)
            continue

        if node_type == "file":
            await send_document(
                token,
                chat_id,
                str(render_template(data.get("url") or "", bot, tg_user, session.answers_json)),
                str(render_template(data.get("caption") or "", bot, tg_user, session.answers_json)) or None,
            )
            current_id = first_target(outgoing, current_id)
            continue

        if node_type == "card":
            title = str(render_template(data.get("title") or "Карточка", bot, tg_user, session.answers_json))
            body = str(render_template(data.get("text") or "", bot, tg_user, session.answers_json))
            price = str(render_template(data.get("price") or "", bot, tg_user, session.answers_json))
            caption = "\n".join(part for part in [f"<b>{title}</b>", body, price] if part)
            node_edges = outgoing.get(current_id) or []
            markup = menu_keyboard(node_edges)
            if data.get("image_url"):
                await send_photo(token, chat_id, str(render_template(data.get("image_url"), bot, tg_user, session.answers_json)), caption, markup)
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
            current_id = condition_target(outgoing, current_id, session, bot, tg_user, node)
            continue

        if node_type in {"buttons", "menu"}:
            node_edges = outgoing.get(current_id) or []
            await send_message(
                token,
                chat_id,
                str(render_template(data.get("text") or data.get("title") or "Выберите действие:", bot, tg_user, session.answers_json)),
                menu_keyboard(node_edges),
            )
            session.current_node_id = current_id
            await db.commit()
            return

        if node_type == "reply_keyboard":
            node_edges = outgoing.get(current_id) or []
            await send_message(
                token,
                chat_id,
                str(render_template(data.get("text") or data.get("title") or "Выберите действие:", bot, tg_user, session.answers_json)),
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
            answers, form_values = answer_buckets(session.answers_json or {})
            session.current_node_id = current_id
            session.current_form_id = form.id
            session.current_step = 0
            session.answers_json = {"answers": dict(answers), "form": dict(form_values)}
            await db.commit()
            if form.intro_message:
                await send_message(token, chat_id, render_template(form.intro_message, bot, tg_user, session.answers_json))
            next_index = _next_unanswered_index(questions, 0, session.answers_json)
            if next_index is None:
                session.current_form_id = None
                session.current_step = 0
                await db.commit()
                current_id = first_target(outgoing, current_id)
                continue
            session.current_step = next_index
            await db.commit()
            await send_message(token, chat_id, render_template(questions[next_index].question_text, bot, tg_user, session.answers_json), _question_keyboard(questions[next_index]))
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
    error = _validate_answer(current_q, text)
    if error:
        await send_message(token, chat_id, error)
        await send_message(token, chat_id, render_template(current_q.question_text, bot, tg_user, session.answers_json), _question_keyboard(current_q))
        return True

    answers, form_values = answer_buckets(session.answers_json or {})
    answers = dict(answers)
    form_values = dict(form_values)
    answers[current_q.question_text] = text
    if current_q.variable_key:
        form_values[current_q.variable_key] = text
    session.answers_json = {"answers": answers, "form": form_values}
    session.current_step += 1
    await db.commit()

    next_index = _next_unanswered_index(questions, session.current_step, session.answers_json)
    if next_index is not None:
        session.current_step = next_index
        await db.commit()
        next_q = questions[next_index]
        await send_message(token, chat_id, render_template(next_q.question_text, bot, tg_user, session.answers_json), _question_keyboard(next_q))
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
    await send_message(token, chat_id, render_template(form.success_message, bot, tg_user, session.answers_json))

    finished_node_id = session.current_node_id
    session.current_form_id = None
    session.current_step = 0
    await db.commit()

    _, outgoing, _ = graph_maps(nodes, edges)
    next_node_id = first_target(outgoing, finished_node_id)
    if next_node_id:
        await run_graph(token, chat_id, tg_user, bot, db, session, nodes, edges, next_node_id)
    return True
