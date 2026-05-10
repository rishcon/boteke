import httpx
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.core.security import decrypt_token
from app.models.admin import BotAdmin, AdminConnectCode
from app.models.bot import Bot
from app.models.button import BotButton
from app.models.form import Form
from app.models.lead import Lead
from app.models.session import BotSession

router = APIRouter()


async def _send_message(token: str, chat_id: int, text: str, reply_markup: dict | None = None):
    payload = {"chat_id": chat_id, "text": text, "parse_mode": "HTML"}
    if reply_markup:
        payload["reply_markup"] = reply_markup
    async with httpx.AsyncClient() as client:
        await client.post(f"https://api.telegram.org/bot{token}/sendMessage", json=payload)


async def _send_main_menu(token: str, chat_id: int, bot: Bot, db: AsyncSession):
    """Send welcome message with main menu buttons."""
    result = await db.execute(
        select(BotButton)
        .where(BotButton.bot_id == bot.id)
        .where(BotButton.is_active == True)
        .order_by(BotButton.row_index, BotButton.sort_order)
    )
    buttons = result.scalars().all()

    keyboard = []
    current_row_index = -1
    current_row = []
    for btn in buttons:
        if btn.row_index != current_row_index:
            if current_row:
                keyboard.append(current_row)
            current_row = []
            current_row_index = btn.row_index
        current_row.append({"text": btn.text, "callback_data": f"btn:{btn.id}"})
    if current_row:
        keyboard.append(current_row)

    markup = {"inline_keyboard": keyboard} if keyboard else None
    welcome = bot.welcome_text or "Добро пожаловать! Выберите действие:"
    await _send_message(token, chat_id, welcome, markup)


@router.post("/{secret}")
async def handle_webhook(secret: str, request: Request, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Bot).where(Bot.webhook_secret == secret, Bot.is_active == True))
    bot = result.scalar_one_or_none()
    if not bot:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Bot not found")

    token = decrypt_token(bot.telegram_token_encrypted)
    update = await request.json()

    # --- Handle callback_query (button press) ---
    if "callback_query" in update:
        cq = update["callback_query"]
        chat_id = cq["message"]["chat"]["id"]
        tg_user = cq["from"]
        data = cq.get("data", "")

        # Answer callback to remove loading spinner
        async with httpx.AsyncClient() as client:
            await client.post(f"https://api.telegram.org/bot{token}/answerCallbackQuery",
                              json={"callback_query_id": cq["id"]})

        if data.startswith("btn:"):
            button_id = int(data.split(":")[1])
            btn_result = await db.execute(select(BotButton).where(BotButton.id == button_id))
            button = btn_result.scalar_one_or_none()

            if not button or button.bot_id != bot.id:
                return {"ok": True}

            if button.action_type == "open_form" and button.target_form_id:
                form_result = await db.execute(
                    select(Form).options(selectinload(Form.questions)).where(Form.id == button.target_form_id)
                )
                form = form_result.scalar_one_or_none()
                if not form or not form.questions:
                    await _send_message(token, chat_id, "Форма не настроена.")
                    return {"ok": True}

                # Create/reset session
                sess_result = await db.execute(
                    select(BotSession).where(BotSession.bot_id == bot.id, BotSession.telegram_user_id == tg_user["id"])
                )
                session = sess_result.scalar_one_or_none()
                if not session:
                    session = BotSession(bot_id=bot.id, telegram_user_id=tg_user["id"])
                    db.add(session)

                session.current_form_id = form.id
                session.current_step = 0
                session.answers_json = {}
                await db.commit()

                intro = form.intro_message or ""
                if intro:
                    await _send_message(token, chat_id, intro)
                await _send_message(token, chat_id, form.questions[0].question_text)

            elif button.action_type == "show_text" and button.content:
                await _send_message(token, chat_id, button.content)

            elif button.action_type == "open_url" and button.url:
                markup = {"inline_keyboard": [[{"text": "Открыть ссылку", "url": button.url}]]}
                await _send_message(token, chat_id, "Нажмите кнопку:", markup)

            elif button.action_type == "back_to_menu":
                await _send_main_menu(token, chat_id, bot, db)

        return {"ok": True}

    # --- Handle regular message ---
    if "message" not in update:
        return {"ok": True}

    msg = update["message"]
    chat_id = msg["chat"]["id"]
    tg_user = msg.get("from", {})
    text = msg.get("text", "").strip()

    # /start command
    if text == "/start":
        # Clear any active session
        sess_result = await db.execute(
            select(BotSession).where(BotSession.bot_id == bot.id, BotSession.telegram_user_id == tg_user.get("id"))
        )
        session = sess_result.scalar_one_or_none()
        if session:
            session.current_form_id = None
            session.current_step = 0
            session.answers_json = {}
            await db.commit()

        await _send_main_menu(token, chat_id, bot, db)
        return {"ok": True}

    # /admin <code> command
    if text.startswith("/admin "):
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
            return {"ok": True}

        code_obj.is_used = True
        admin = BotAdmin(
            bot_id=bot.id,
            telegram_user_id=tg_user["id"],
            name=tg_user.get("first_name"),
        )
        db.add(admin)
        await db.commit()
        await _send_message(token, chat_id, "Вы успешно подключены как администратор. Теперь вы будете получать уведомления о новых заявках.")
        return {"ok": True}

    # Check if user is in the middle of a form
    sess_result = await db.execute(
        select(BotSession).where(BotSession.bot_id == bot.id, BotSession.telegram_user_id == tg_user.get("id"))
    )
    session = sess_result.scalar_one_or_none()

    if not session or not session.current_form_id:
        await _send_main_menu(token, chat_id, bot, db)
        return {"ok": True}

    # Load form and questions
    form_result = await db.execute(
        select(Form).options(selectinload(Form.questions)).where(Form.id == session.current_form_id)
    )
    form = form_result.scalar_one_or_none()
    if not form or not form.questions:
        await _send_main_menu(token, chat_id, bot, db)
        return {"ok": True}

    questions = sorted(form.questions, key=lambda q: q.sort_order)
    current_q = questions[session.current_step]

    # Save answer
    answers = dict(session.answers_json)
    answers[current_q.question_text] = text
    session.answers_json = answers
    session.current_step += 1
    await db.commit()

    if session.current_step < len(questions):
        # Ask next question
        next_q = questions[session.current_step]
        if next_q.question_type == "choice" and next_q.options_json:
            keyboard = [[{"text": opt, "callback_data": f"ans:{opt}"}] for opt in next_q.options_json]
            await _send_message(token, chat_id, next_q.question_text, {"inline_keyboard": keyboard})
        else:
            await _send_message(token, chat_id, next_q.question_text)
    else:
        # Form complete — save lead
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

        # Reset session
        session.current_form_id = None
        session.current_step = 0
        session.answers_json = {}
        await db.commit()
        await db.refresh(lead)

        # Send success message
        await _send_message(token, chat_id, form.success_message)

        # Notify bot admins
        admins_result = await db.execute(
            select(BotAdmin).where(BotAdmin.bot_id == bot.id, BotAdmin.is_active == True)
        )
        admins = admins_result.scalars().all()
        if admins:
            answers_text = "\n".join(f"<b>{q}</b>: {a}" for q, a in lead.answers_json.items())
            notification = (
                f"📋 <b>Новая заявка</b>\n"
                f"Бот: {bot.name}\n"
                f"Форма: {form.title}\n"
                f"Клиент: {lead.telegram_first_name or ''} "
                f"{'@' + lead.telegram_username if lead.telegram_username else ''}\n\n"
                f"{answers_text}"
            )
            for admin in admins:
                await _send_message(token, admin.telegram_user_id, notification)

    return {"ok": True}
