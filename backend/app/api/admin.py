import random
import string

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.core.database import get_db
from app.core.deps import get_current_admin, get_current_user
from app.models.admin import AdminConnectCode
from app.models.bot import Bot
from app.models.lead import Lead
from app.models.user import User
from app.schemas.user import UserOut
from app.schemas.bot import BotOut

router = APIRouter()
bot_router = APIRouter()


def _generate_code(length: int = 6) -> str:
    return "".join(random.choices(string.digits, k=length))


# --- Admin notification connect (mounted under /bots prefix) ---

@bot_router.post("/{bot_id}/admin-code")
async def generate_admin_code(
    bot_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Generate a one-time code for connecting a Telegram admin to this bot."""
    result = await db.execute(select(Bot).where(Bot.id == bot_id, Bot.user_id == current_user.id))
    bot = result.scalar_one_or_none()
    if not bot:
        from fastapi import HTTPException, status
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Bot not found")

    code = _generate_code()
    # Ensure uniqueness
    while True:
        exists = await db.execute(select(AdminConnectCode).where(AdminConnectCode.code == code, AdminConnectCode.is_used == False))
        if not exists.scalar_one_or_none():
            break
        code = _generate_code()

    connect_code = AdminConnectCode(bot_id=bot_id, code=code)
    db.add(connect_code)
    await db.commit()

    return {
        "code": code,
        "instruction": f"Откройте вашего Telegram-бота и отправьте команду: /admin {code}",
    }


# --- Platform admin panel ---

@router.get("/users", response_model=list[UserOut])
async def list_users(
    _: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(User).order_by(User.created_at.desc()))
    return result.scalars().all()


@router.post("/users/{user_id}/block")
async def block_user(
    user_id: int,
    _: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        from fastapi import HTTPException, status
        raise HTTPException(status_code=404, detail="User not found")
    user.is_active = False
    await db.commit()
    return {"message": f"User {user.email} blocked"}


@router.get("/bots", response_model=list[BotOut])
async def list_all_bots(
    _: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Bot).order_by(Bot.created_at.desc()))
    return result.scalars().all()


@router.get("/stats")
async def platform_stats(
    _: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    users_count = (await db.execute(select(func.count()).select_from(User))).scalar()
    bots_count = (await db.execute(select(func.count()).select_from(Bot))).scalar()
    active_bots = (await db.execute(select(func.count()).select_from(Bot).where(Bot.is_active == True))).scalar()
    leads_count = (await db.execute(select(func.count()).select_from(Lead))).scalar()

    return {
        "users": users_count,
        "bots": bots_count,
        "active_bots": active_bots,
        "leads": leads_count,
    }
