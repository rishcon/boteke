from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.bot import Bot
from app.models.button import BotButton
from app.models.user import User
from app.schemas.button import ButtonCreate, ButtonUpdate, ButtonOut

router = APIRouter()


async def _get_bot(bot_id: int, user_id: int, db: AsyncSession) -> Bot:
    result = await db.execute(select(Bot).where(Bot.id == bot_id))
    bot = result.scalar_one_or_none()
    if not bot or bot.user_id != user_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Bot not found")
    return bot


@router.get("/bots/{bot_id}/buttons", response_model=list[ButtonOut])
async def list_buttons(
    bot_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await _get_bot(bot_id, current_user.id, db)
    result = await db.execute(
        select(BotButton)
        .where(BotButton.bot_id == bot_id)
        .order_by(BotButton.row_index, BotButton.sort_order)
    )
    return result.scalars().all()


@router.post("/bots/{bot_id}/buttons", response_model=ButtonOut, status_code=status.HTTP_201_CREATED)
async def create_button(
    bot_id: int,
    data: ButtonCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await _get_bot(bot_id, current_user.id, db)
    button = BotButton(**data.model_dump(), bot_id=bot_id)
    db.add(button)
    await db.commit()
    await db.refresh(button)
    return button


@router.put("/buttons/{button_id}", response_model=ButtonOut)
async def update_button(
    button_id: int,
    data: ButtonUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(BotButton).where(BotButton.id == button_id))
    button = result.scalar_one_or_none()
    if not button:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Button not found")
    await _get_bot(button.bot_id, current_user.id, db)

    for field, value in data.model_dump(exclude_none=True).items():
        setattr(button, field, value)

    await db.commit()
    await db.refresh(button)
    return button


@router.delete("/buttons/{button_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_button(
    button_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(BotButton).where(BotButton.id == button_id))
    button = result.scalar_one_or_none()
    if not button:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Button not found")
    await _get_bot(button.bot_id, current_user.id, db)
    await db.delete(button)
    await db.commit()
