import secrets

import httpx
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.database import get_db
from app.core.deps import get_current_user
from app.core.security import encrypt_token, decrypt_token
from app.core.config import settings
from app.models.bot import Bot
from app.models.user import User
from app.schemas.bot import BotCreate, BotUpdate, BotOut, BotConnectToken, BotConnectResult

router = APIRouter()


def _bot_or_404(bot: Bot | None, user_id: int) -> Bot:
    if not bot or bot.user_id != user_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Bot not found")
    return bot


@router.get("", response_model=list[BotOut])
async def list_bots(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Bot).where(Bot.user_id == current_user.id).order_by(Bot.created_at.desc()))
    return result.scalars().all()


@router.post("", response_model=BotOut, status_code=status.HTTP_201_CREATED)
async def create_bot(
    data: BotCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    bot = Bot(**data.model_dump(), user_id=current_user.id)
    db.add(bot)
    await db.commit()
    await db.refresh(bot)
    return bot


@router.get("/{bot_id}", response_model=BotOut)
async def get_bot(
    bot_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Bot).where(Bot.id == bot_id))
    return _bot_or_404(result.scalar_one_or_none(), current_user.id)


@router.put("/{bot_id}", response_model=BotOut)
async def update_bot(
    bot_id: int,
    data: BotUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Bot).where(Bot.id == bot_id))
    bot = _bot_or_404(result.scalar_one_or_none(), current_user.id)

    for field, value in data.model_dump(exclude_none=True).items():
        setattr(bot, field, value)

    await db.commit()
    await db.refresh(bot)
    return bot


@router.delete("/{bot_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_bot(
    bot_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Bot).where(Bot.id == bot_id))
    bot = _bot_or_404(result.scalar_one_or_none(), current_user.id)
    await db.delete(bot)
    await db.commit()


@router.post("/{bot_id}/connect", response_model=BotConnectResult)
async def connect_bot(
    bot_id: int,
    data: BotConnectToken,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Bot).where(Bot.id == bot_id))
    bot = _bot_or_404(result.scalar_one_or_none(), current_user.id)

    # Validate token with Telegram
    async with httpx.AsyncClient() as client:
        resp = await client.get(f"https://api.telegram.org/bot{data.token}/getMe")
        if resp.status_code != 200 or not resp.json().get("ok"):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid Telegram token")
        tg_bot_info = resp.json()["result"]

    webhook_secret = secrets.token_hex(32)
    webhook_url = f"{settings.APP_URL}/webhook/{webhook_secret}"

    async with httpx.AsyncClient() as client:
        wh_resp = await client.post(
            f"https://api.telegram.org/bot{data.token}/setWebhook",
            json={"url": webhook_url},
        )
        webhook_result = wh_resp.json()
        if not webhook_result.get("ok"):
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=webhook_result.get("description") or "Failed to set webhook",
            )

    bot.telegram_token_encrypted = encrypt_token(data.token)
    bot.telegram_username = tg_bot_info.get("username")
    bot.webhook_secret = webhook_secret
    bot.is_active = True

    await db.commit()
    await db.refresh(bot)

    return BotConnectResult(
        telegram_username=bot.telegram_username,
        message=f"Бот @{bot.telegram_username} успешно подключён и активен",
    )


@router.post("/{bot_id}/disconnect", status_code=status.HTTP_200_OK)
async def disconnect_bot(
    bot_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Bot).where(Bot.id == bot_id))
    bot = _bot_or_404(result.scalar_one_or_none(), current_user.id)

    if bot.telegram_token_encrypted:
        token = decrypt_token(bot.telegram_token_encrypted)
        async with httpx.AsyncClient() as client:
            await client.post(f"https://api.telegram.org/bot{token}/deleteWebhook")

    bot.telegram_token_encrypted = None
    bot.telegram_username = None
    bot.webhook_secret = None
    bot.is_active = False

    await db.commit()
    return {"message": "Бот отключён"}
