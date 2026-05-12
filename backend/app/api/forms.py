import re

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.core.deps import get_current_user, get_bot_or_404
from app.models.form import Form, FormQuestion
from app.models.user import User
from app.schemas.form import FormCreate, FormUpdate, FormOut, QuestionCreate, QuestionUpdate, QuestionOut

router = APIRouter()


def _slug_key(value: str) -> str:
    value = str(value or "").strip().lower()
    replacements = {
        "имя": "name",
        "телефон": "phone",
        "номер": "phone",
        "почта": "email",
        "услуга": "service",
        "дата": "date",
        "время": "time",
    }
    for needle, key in replacements.items():
        if needle in value:
            return key
    key = re.sub(r"[^a-z0-9_]+", "_", value)
    key = re.sub(r"_+", "_", key).strip("_")
    return key[:50] or "field"


async def _unique_variable_key(form_id: int, db: AsyncSession, desired: str) -> str:
    base = _slug_key(desired)
    result = await db.execute(select(FormQuestion.variable_key).where(FormQuestion.form_id == form_id))
    existing = {key for key in result.scalars().all() if key}
    if base not in existing:
        return base
    index = 2
    while f"{base}_{index}" in existing:
        index += 1
    return f"{base}_{index}"


async def _get_form(form_id: int, user_id: int, db: AsyncSession) -> Form:
    result = await db.execute(
        select(Form).options(selectinload(Form.questions)).where(Form.id == form_id)
    )
    form = result.scalar_one_or_none()
    if not form:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Form not found")
    await get_bot_or_404(form.bot_id, user_id, db)
    return form


@router.get("/bots/{bot_id}/forms", response_model=list[FormOut])
async def list_forms(
    bot_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await get_bot_or_404(bot_id, current_user.id, db)
    result = await db.execute(
        select(Form).options(selectinload(Form.questions)).where(Form.bot_id == bot_id)
    )
    return result.scalars().all()


@router.post("/bots/{bot_id}/forms", response_model=FormOut, status_code=status.HTTP_201_CREATED)
async def create_form(
    bot_id: int,
    data: FormCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await get_bot_or_404(bot_id, current_user.id, db)
    form = Form(**data.model_dump(), bot_id=bot_id)
    db.add(form)
    await db.commit()
    await db.refresh(form)
    # reload with questions
    result = await db.execute(
        select(Form).options(selectinload(Form.questions)).where(Form.id == form.id)
    )
    return result.scalar_one()


@router.get("/forms/{form_id}", response_model=FormOut)
async def get_form(
    form_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await _get_form(form_id, current_user.id, db)


@router.put("/forms/{form_id}", response_model=FormOut)
async def update_form(
    form_id: int,
    data: FormUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    form = await _get_form(form_id, current_user.id, db)
    for field, value in data.model_dump(exclude_none=True).items():
        setattr(form, field, value)
    await db.commit()
    result = await db.execute(
        select(Form).options(selectinload(Form.questions)).where(Form.id == form_id)
    )
    return result.scalar_one()


@router.delete("/forms/{form_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_form(
    form_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    form = await _get_form(form_id, current_user.id, db)
    await db.delete(form)
    await db.commit()


# --- Questions ---

@router.get("/forms/{form_id}/questions", response_model=list[QuestionOut])
async def list_questions(
    form_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    form = await _get_form(form_id, current_user.id, db)
    return form.questions


@router.post("/forms/{form_id}/questions", response_model=QuestionOut, status_code=status.HTTP_201_CREATED)
async def create_question(
    form_id: int,
    data: QuestionCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await _get_form(form_id, current_user.id, db)
    payload = data.model_dump()
    payload["variable_key"] = await _unique_variable_key(
        form_id,
        db,
        payload.get("variable_key") or payload.get("question_text") or payload.get("question_type") or "field",
    )
    question = FormQuestion(**payload, form_id=form_id)
    db.add(question)
    await db.commit()
    await db.refresh(question)
    return question


@router.put("/questions/{question_id}", response_model=QuestionOut)
async def update_question(
    question_id: int,
    data: QuestionUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(FormQuestion).where(FormQuestion.id == question_id))
    question = result.scalar_one_or_none()
    if not question:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Question not found")
    await _get_form(question.form_id, current_user.id, db)

    for field, value in data.model_dump(exclude_none=True).items():
        setattr(question, field, value)

    await db.commit()
    await db.refresh(question)
    return question


@router.delete("/questions/{question_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_question(
    question_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(FormQuestion).where(FormQuestion.id == question_id))
    question = result.scalar_one_or_none()
    if not question:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Question not found")
    await _get_form(question.form_id, current_user.id, db)
    await db.delete(question)
    await db.commit()
