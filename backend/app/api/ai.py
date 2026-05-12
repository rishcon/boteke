from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.core.deps import get_bot_or_404, get_current_user
from app.models.form import Form, FormQuestion
from app.models.scenario import BotScenario
from app.models.user import User
from app.schemas.ai import AIApplyRequest, AIBuilderResponse, AIGenerateRequest
from app.services.ai_builder import generate_ai_draft, repair_ai_graph, slug_key
from app.services.scenario_validation import validate_graph

router = APIRouter()


async def _get_or_create_scenario(bot_id: int, db: AsyncSession) -> BotScenario:
    result = await db.execute(select(BotScenario).where(BotScenario.bot_id == bot_id))
    scenario = result.scalar_one_or_none()
    if scenario:
        return scenario
    scenario = BotScenario(
        bot_id=bot_id,
        draft_nodes_json=[],
        draft_edges_json=[],
        draft_viewport_json={"x": 0, "y": 0, "zoom": 0.85},
    )
    db.add(scenario)
    await db.flush()
    return scenario


async def _load_forms(bot_id: int, db: AsyncSession) -> list[dict]:
    result = await db.execute(select(Form).options(selectinload(Form.questions)).where(Form.bot_id == bot_id))
    forms = result.scalars().all()
    return [
        {
            "id": form.id,
            "bot_id": form.bot_id,
            "title": form.title,
            "description": form.description,
            "intro_message": form.intro_message,
            "success_message": form.success_message,
            "created_at": form.created_at,
            "questions": [
                {
                    "id": question.id,
                    "form_id": question.form_id,
                    "question_text": question.question_text,
                    "question_type": question.question_type,
                    "variable_key": question.variable_key,
                    "options_json": question.options_json,
                    "required": question.required,
                    "sort_order": question.sort_order,
                }
                for question in form.questions
            ],
        }
        for form in forms
    ]


async def _unique_variable_key(form_id: int, db: AsyncSession, desired: str) -> str:
    base = slug_key(desired)
    result = await db.execute(select(FormQuestion.variable_key).where(FormQuestion.form_id == form_id))
    existing = {key for key in result.scalars().all() if key}
    if base not in existing:
        return base
    index = 2
    while f"{base}_{index}" in existing:
        index += 1
    return f"{base}_{index}"


async def _create_ai_forms(bot_id: int, forms_payload: list[dict], db: AsyncSession) -> tuple[dict[str, int], set[str]]:
    ref_to_id: dict[str, int] = {}
    form_keys: set[str] = set()
    for form_payload in forms_payload:
        ref = form_payload.get("ref")
        form = Form(
            bot_id=bot_id,
            title=form_payload.get("title") or "Форма заявки",
            intro_message=form_payload.get("intro_message") or "Оставьте данные, и мы свяжемся с вами.",
            success_message=form_payload.get("success_message") or "Спасибо! Заявка принята.",
        )
        db.add(form)
        await db.flush()
        if ref:
            ref_to_id[ref] = form.id
        for index, question_payload in enumerate(form_payload.get("questions") or []):
            variable_key = await _unique_variable_key(
                form.id,
                db,
                question_payload.get("variable_key") or question_payload.get("question_text") or f"field_{index + 1}",
            )
            form_keys.add(variable_key)
            db.add(FormQuestion(
                form_id=form.id,
                question_text=question_payload.get("question_text") or f"Вопрос {index + 1}",
                question_type=question_payload.get("question_type") or "text",
                variable_key=variable_key,
                options_json=question_payload.get("options_json") or None,
                required=bool(question_payload.get("required", True)),
                sort_order=index,
            ))
    await db.flush()
    return ref_to_id, form_keys


def _replace_form_refs(nodes: list[dict], ref_to_id: dict[str, int]) -> list[dict]:
    updated = []
    default_form_id = next(iter(ref_to_id.values()), None) if len(ref_to_id) == 1 else None
    for node in nodes:
        copy = {**node, "data": dict(node.get("data") or {})}
        if copy.get("type") == "form":
            ref = copy["data"].get("form_ref")
            if ref and ref in ref_to_id:
                copy["data"]["form_id"] = ref_to_id[ref]
                copy["data"]["form_title"] = copy["data"].get("form_title") or copy["data"].get("title") or "Форма"
                copy["data"].pop("form_ref", None)
            elif default_form_id:
                copy["data"]["form_id"] = default_form_id
                copy["data"]["form_title"] = copy["data"].get("form_title") or copy["data"].get("title") or "Форма"
                copy["data"].pop("form_ref", None)
        updated.append(copy)
    return updated


@router.post("/bots/{bot_id}/ai/generate", response_model=AIBuilderResponse)
async def generate_ai_scenario(
    bot_id: int,
    data: AIGenerateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await get_bot_or_404(bot_id, current_user.id, db)
    if len(data.prompt.strip()) < 12:
        return AIBuilderResponse(
            status="needs_clarification",
            summary="Нужно чуть больше деталей, чтобы собрать полезного бота.",
            questions=[
                "Для какого бизнеса или услуги нужен бот?",
                "Какие данные нужно спросить у клиента?",
                "Какие варианты выбора должны быть в меню?",
            ],
        )
    draft = await generate_ai_draft(data.prompt, data.mode, data.nodes, data.edges, data.forms)
    return AIBuilderResponse(**draft)


@router.post("/bots/{bot_id}/ai/apply")
async def apply_ai_scenario(
    bot_id: int,
    data: AIApplyRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await get_bot_or_404(bot_id, current_user.id, db)
    draft = data.draft or {}
    if draft.get("status") != "ready":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="AI draft не готов к применению.")

    ref_to_id, form_keys = await _create_ai_forms(bot_id, draft.get("forms") or [], db)
    nodes = _replace_form_refs(draft.get("nodes") or [], ref_to_id)
    edges = draft.get("edges") or []
    nodes, edges = repair_ai_graph(nodes, edges)
    valid_form_ids = set(ref_to_id.values())

    existing_forms = await db.execute(select(Form.id).where(Form.bot_id == bot_id))
    valid_form_ids.update(existing_forms.scalars().all())
    existing_keys = await db.execute(select(FormQuestion.variable_key).join(Form).where(Form.bot_id == bot_id))
    form_keys.update(key for key in existing_keys.scalars().all() if key)

    errors = validate_graph(nodes, edges, valid_form_ids, form_keys)
    if errors:
        if any("форм" in str(error).lower() for error in errors):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="AI создал блок формы без привязки к форме. Нажмите 'Сгенерировать' еще раз или уточните, какие данные нужно собрать.",
            )
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=errors)

    scenario = await _get_or_create_scenario(bot_id, db)
    scenario.draft_nodes_json = nodes
    scenario.draft_edges_json = edges
    scenario.draft_viewport_json = {"x": 0, "y": 0, "zoom": 0.85}
    scenario.updated_at = datetime.now(timezone.utc)
    await db.commit()

    return {
        "summary": draft.get("summary") or "AI-сценарий применен.",
        "nodes": nodes,
        "edges": edges,
        "forms": await _load_forms(bot_id, db),
        "warnings": draft.get("warnings") or [],
    }
