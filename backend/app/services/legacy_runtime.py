from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.admin import AdminConnectCode, BotAdmin
from app.models.bot import Bot
from app.models.button import BotButton
from app.services.telegram import send_message


async def send_main_menu(token: str, chat_id: int, bot: Bot, db: AsyncSession):
    result = await db.execute(
        select(BotButton)
        .where(BotButton.bot_id == bot.id)
        .where(BotButton.is_active == True)
        .order_by(BotButton.row_index, BotButton.sort_order)
    )
    buttons = result.scalars().all()
    keyboard = [[{"text": btn.text, "callback_data": f"btn:{btn.id}"}] for btn in buttons]
    await send_message(token, chat_id, bot.welcome_text or "Добро пожаловать! Выберите действие:", {"inline_keyboard": keyboard} if keyboard else None)


async def handle_admin_command(token: str, chat_id: int, tg_user: dict, text: str, bot: Bot, db: AsyncSession) -> bool:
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
        await send_message(token, chat_id, "Код неверный или уже использован.")
        return True

    code_obj.is_used = True
    db.add(BotAdmin(bot_id=bot.id, telegram_user_id=tg_user["id"], name=tg_user.get("first_name")))
    await db.commit()
    await send_message(token, chat_id, "Вы подключены как администратор. Теперь вы будете получать уведомления о новых заявках.")
    return True


async def handle_legacy_callback(token: str, chat_id: int, tg_user: dict, data: str, bot: Bot, db: AsyncSession):
    if not data.startswith("btn:"):
        return
    button_id = int(data.split(":")[1])
    btn_result = await db.execute(select(BotButton).where(BotButton.id == button_id))
    button = btn_result.scalar_one_or_none()
    if not button or button.bot_id != bot.id:
        return

    if button.action_type == "show_text" and button.content:
        await send_message(token, chat_id, button.content)
    elif button.action_type == "open_url" and button.url:
        await send_message(token, chat_id, "Нажмите кнопку:", {"inline_keyboard": [[{"text": "Открыть ссылку", "url": button.url}]]})
    elif button.action_type == "back_to_menu":
        await send_main_menu(token, chat_id, bot, db)
