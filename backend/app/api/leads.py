from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.bot import Bot
from app.models.lead import Lead
from app.models.user import User
from app.schemas.lead import LeadOut, LeadStatusUpdate, LEAD_STATUSES

router = APIRouter()


async def _get_bot(bot_id: int, user_id: int, db: AsyncSession) -> Bot:
    result = await db.execute(select(Bot).where(Bot.id == bot_id))
    bot = result.scalar_one_or_none()
    if not bot or bot.user_id != user_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Bot not found")
    return bot


@router.get("/bots/{bot_id}/leads", response_model=list[LeadOut])
async def list_leads(
    bot_id: int,
    status_filter: str | None = Query(None, alias="status"),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await _get_bot(bot_id, current_user.id, db)
    query = select(Lead).where(Lead.bot_id == bot_id).order_by(Lead.created_at.desc())
    if status_filter:
        query = query.where(Lead.status == status_filter)
    result = await db.execute(query)
    return result.scalars().all()


@router.get("/leads/{lead_id}", response_model=LeadOut)
async def get_lead(
    lead_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Lead).where(Lead.id == lead_id))
    lead = result.scalar_one_or_none()
    if not lead:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lead not found")
    await _get_bot(lead.bot_id, current_user.id, db)
    return lead


@router.put("/leads/{lead_id}/status", response_model=LeadOut)
async def update_lead_status(
    lead_id: int,
    data: LeadStatusUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if data.status not in LEAD_STATUSES:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Invalid status. Choose from: {LEAD_STATUSES}")

    result = await db.execute(select(Lead).where(Lead.id == lead_id))
    lead = result.scalar_one_or_none()
    if not lead:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lead not found")
    await _get_bot(lead.bot_id, current_user.id, db)

    lead.status = data.status
    if data.comment is not None:
        lead.comment = data.comment

    await db.commit()
    await db.refresh(lead)
    return lead
