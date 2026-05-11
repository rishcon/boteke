from datetime import datetime, timezone
from urllib.parse import urlparse

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.bot import Bot
from app.models.button import BotButton
from app.models.form import Form
from app.models.scenario import BotScenario
from app.models.user import User
from app.schemas.scenario import ScenarioOut, ScenarioPayload, ScenarioPublishResult

router = APIRouter()


def _node(node_id: str, node_type: str, x: int, y: int, data: dict) -> dict:
    return {"id": node_id, "type": node_type, "position": {"x": x, "y": y}, "data": data}


def _edge(edge_id: str, source: str, target: str, label: str = "", row: int = 0, order: int = 0) -> dict:
    return {
        "id": edge_id,
        "source": source,
        "target": target,
        "label": label,
        "data": {"label": label, "row": row, "order": order},
    }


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


async def _get_bot(bot_id: int, user_id: int, db: AsyncSession) -> Bot:
    result = await db.execute(select(Bot).where(Bot.id == bot_id))
    bot = result.scalar_one_or_none()
    if not bot or bot.user_id != user_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Bot not found")
    return bot


async def _legacy_to_graph(bot: Bot, db: AsyncSession) -> tuple[list[dict], list[dict], dict]:
    buttons_result = await db.execute(
        select(BotButton)
        .where(BotButton.bot_id == bot.id)
        .order_by(BotButton.row_index, BotButton.sort_order)
    )
    forms_result = await db.execute(
        select(Form).options(selectinload(Form.questions)).where(Form.bot_id == bot.id)
    )
    buttons = buttons_result.scalars().all()
    forms_by_id = {form.id: form for form in forms_result.scalars().all()}

    nodes = [
        _node("start", "start", 120, 80, {"title": "Старт"}),
        _node(
            "welcome",
            "text",
            120,
            230,
            {
                "title": "Приветствие",
                "text": bot.welcome_text or "Привет! Добро пожаловать. Выберите, что вас интересует:",
            },
        ),
        _node("menu", "menu", 120, 400, {"title": "Главное меню", "text": "Выберите действие", "columns": 1}),
    ]
    edges = [
        _edge("edge-start-welcome", "start", "welcome"),
        _edge("edge-welcome-menu", "welcome", "menu"),
    ]

    columns = [-260, 120, 500]
    for index, button in enumerate(buttons):
        col = columns[index % len(columns)]
        row = index // len(columns)
        node_id = f"legacy-button-{button.id}"
        if button.action_type == "open_form" and button.target_form_id:
            form = forms_by_id.get(button.target_form_id)
            nodes.append(_node(node_id, "form", col, 620 + row * 190, {"title": form.title if form else button.text, "form_id": button.target_form_id}))
        elif button.action_type == "open_url":
            nodes.append(_node(node_id, "link", col, 620 + row * 190, {"title": button.text, "text": "Открыть ссылку", "button_text": "Открыть", "url": button.url or ""}))
        elif button.action_type == "back_to_menu":
            edges.append(_edge(f"edge-menu-back-{button.id}", "menu", "menu", button.text, button.row_index, button.sort_order))
            continue
        else:
            nodes.append(_node(node_id, "text", col, 620 + row * 190, {"title": button.text, "text": button.content or button.text}))
        edges.append(_edge(f"edge-menu-{button.id}", "menu", node_id, button.text, button.row_index, button.sort_order))

    if len(nodes) == 3:
        nodes.append(_node("empty-end", "end", 120, 620, {"title": "Финал"}))
        edges.append(_edge("edge-menu-end", "menu", "empty-end", "Завершить"))

    return nodes, edges, {"x": 0, "y": 0, "zoom": 0.85}


async def _get_or_create_scenario(bot: Bot, db: AsyncSession) -> BotScenario:
    result = await db.execute(select(BotScenario).where(BotScenario.bot_id == bot.id))
    scenario = result.scalar_one_or_none()
    if scenario:
        return scenario

    nodes, edges, viewport = await _legacy_to_graph(bot, db)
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


def _is_url(value: str) -> bool:
    parsed = urlparse(str(value or ""))
    return parsed.scheme in {"http", "https"} and bool(parsed.netloc)


def validate_graph(nodes: list[dict], edges: list[dict], valid_form_ids: set[int] | None = None) -> list[str]:
    errors: list[str] = []
    node_by_id = {str(node.get("id")): node for node in nodes if node.get("id")}
    starts = [node for node in nodes if node.get("type") == "start"]
    valid_form_ids = valid_form_ids or set()

    if len(starts) != 1:
        errors.append("В сценарии должен быть ровно один блок Старт.")

    outgoing: dict[str, list[dict]] = {}
    for edge in edges:
        source = str(edge.get("source") or "")
        target = str(edge.get("target") or "")
        if source not in node_by_id or target not in node_by_id:
            errors.append("Все переходы должны вести между существующими блоками.")
            continue
        outgoing.setdefault(source, []).append(edge)

    if starts:
        seen = set()
        stack = [starts[0]["id"]]
        while stack:
            current = stack.pop()
            if current in seen:
                continue
            seen.add(current)
            stack.extend(edge["target"] for edge in outgoing.get(current, []) if edge.get("target") not in seen)
        if any(node.get("id") not in seen for node in nodes):
            errors.append("В сценарии есть блоки без пути от Старт.")

    for node in nodes:
        node_type = node.get("type")
        data = node.get("data") or {}
        if node_type == "text" and not str(data.get("text") or "").strip():
            errors.append("У текстового блока должен быть текст.")
        if node_type in {"buttons", "menu", "reply_keyboard"}:
            node_edges = outgoing.get(node["id"], [])
            if not node_edges:
                errors.append("У меню должен быть хотя бы один переход.")
            for edge in node_edges:
                label = edge.get("label") or (edge.get("data") or {}).get("label")
                if not str(label or "").strip():
                    errors.append("У каждого перехода из меню должна быть подпись кнопки.")
        if node_type == "form" and data.get("form_id") not in valid_form_ids:
            errors.append("У блока формы должна быть выбрана форма.")
        if node_type == "link" and not _is_url(data.get("url")):
            errors.append("У блока ссылки должен быть корректный URL.")
        if node_type in {"photo", "file"} and not _is_url(data.get("url")):
            errors.append("У медиа-блоков должна быть корректная ссылка на файл.")
        if node_type == "card" and not str(data.get("title") or "").strip():
            errors.append("У карточки должен быть заголовок.")
        if node_type == "condition" and len(outgoing.get(node["id"], [])) < 2:
            errors.append("У условия должно быть минимум два выхода.")

    return list(dict.fromkeys(errors))


@router.get("/bots/{bot_id}/scenario", response_model=ScenarioOut)
async def get_scenario(
    bot_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    bot = await _get_bot(bot_id, current_user.id, db)
    return _scenario_out(await _get_or_create_scenario(bot, db))


@router.put("/bots/{bot_id}/scenario", response_model=ScenarioOut)
async def save_scenario(
    bot_id: int,
    data: ScenarioPayload,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    bot = await _get_bot(bot_id, current_user.id, db)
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
    bot = await _get_bot(bot_id, current_user.id, db)
    scenario = await _get_or_create_scenario(bot, db)
    forms_result = await db.execute(select(Form.id).where(Form.bot_id == bot.id))
    errors = validate_graph(scenario.draft_nodes_json or [], scenario.draft_edges_json or [], set(forms_result.scalars().all()))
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
