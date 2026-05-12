from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.deps import get_bot_or_404, get_current_user
from app.models.form import Form, FormQuestion
from app.models.scenario import BotScenario
from app.models.user import User
from app.schemas.scenario import ScenarioOut, ScenarioPayload, ScenarioPublishResult
from app.services.legacy_converter import legacy_to_graph
from app.services.scenario_validation import validate_graph

router = APIRouter()


def _scenario_out(scenario: BotScenario) -> ScenarioOut:
    return ScenarioOut(
        id=scenario.id,
        bot_id=scenario.bot_id,
        nodes=scenario.draft_nodes_json or [],
        edges=scenario.draft_edges_json or [],
        viewport=scenario.draft_viewport_json or {},
        published_at=scenario.published_at,
        updated_at=scenario.updated_at,
    )


async def _get_or_create_scenario(bot, db: AsyncSession) -> BotScenario:
    result = await db.execute(select(BotScenario).where(BotScenario.bot_id == bot.id))
    scenario = result.scalar_one_or_none()
    if scenario:
        return scenario

    nodes, edges, viewport = await legacy_to_graph(bot, db)
    scenario = BotScenario(
        bot_id=bot.id,
        draft_nodes_json=nodes,
        draft_edges_json=edges,
        draft_viewport_json=viewport,
    )
    db.add(scenario)
    await db.commit()
    await db.refresh(scenario)
    return scenario


@router.get("/bots/{bot_id}/scenario", response_model=ScenarioOut)
async def get_scenario(
    bot_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    bot = await get_bot_or_404(bot_id, current_user.id, db)
    return _scenario_out(await _get_or_create_scenario(bot, db))


@router.put("/bots/{bot_id}/scenario", response_model=ScenarioOut)
async def save_scenario(
    bot_id: int,
    data: ScenarioPayload,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    bot = await get_bot_or_404(bot_id, current_user.id, db)
    scenario = await _get_or_create_scenario(bot, db)
    scenario.draft_nodes_json = data.nodes
    scenario.draft_edges_json = data.edges
    scenario.draft_viewport_json = data.viewport
    scenario.updated_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(scenario)
    return _scenario_out(scenario)


@router.post("/bots/{bot_id}/scenario/publish", response_model=ScenarioPublishResult)
async def publish_scenario(
    bot_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    bot = await get_bot_or_404(bot_id, current_user.id, db)
    scenario = await _get_or_create_scenario(bot, db)
    forms_result = await db.execute(select(Form.id).where(Form.bot_id == bot.id))
    keys_result = await db.execute(select(FormQuestion.variable_key).join(Form).where(Form.bot_id == bot.id))
    errors = validate_graph(
        scenario.draft_nodes_json or [],
        scenario.draft_edges_json or [],
        set(forms_result.scalars().all()),
        {key for key in keys_result.scalars().all() if key},
    )
    if errors:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=errors)

    now = datetime.now(timezone.utc)
    scenario.published_nodes_json = scenario.draft_nodes_json
    scenario.published_edges_json = scenario.draft_edges_json
    scenario.published_at = now
    scenario.updated_at = now
    await db.commit()
    await db.refresh(scenario)
    return ScenarioPublishResult(**_scenario_out(scenario).model_dump(), message="Сценарий опубликован")
