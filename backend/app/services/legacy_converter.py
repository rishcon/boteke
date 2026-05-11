from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.bot import Bot
from app.models.button import BotButton
from app.models.form import Form


def node(node_id: str, node_type: str, x: int, y: int, data: dict) -> dict:
    return {"id": node_id, "type": node_type, "position": {"x": x, "y": y}, "data": data}


def edge(edge_id: str, source: str, target: str, label: str = "", row: int = 0, order: int = 0) -> dict:
    return {
        "id": edge_id,
        "source": source,
        "target": target,
        "label": label,
        "data": {"label": label, "row": row, "order": order},
    }


async def legacy_to_graph(bot: Bot, db: AsyncSession) -> tuple[list[dict], list[dict], dict]:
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
        node("start", "start", 120, 80, {"title": "Старт"}),
        node(
            "welcome",
            "text",
            120,
            230,
            {
                "title": "Приветствие",
                "text": bot.welcome_text or "Привет! Добро пожаловать. Выберите, что вас интересует:",
            },
        ),
        node("menu", "menu", 120, 400, {"title": "Главное меню", "text": "Выберите действие", "columns": 1}),
    ]
    edges = [
        edge("edge-start-welcome", "start", "welcome"),
        edge("edge-welcome-menu", "welcome", "menu"),
    ]

    columns = [-260, 120, 500]
    for index, button in enumerate(buttons):
        col = columns[index % len(columns)]
        row = index // len(columns)
        node_id = f"legacy-button-{button.id}"
        if button.action_type == "open_form" and button.target_form_id:
            form = forms_by_id.get(button.target_form_id)
            nodes.append(node(node_id, "form", col, 620 + row * 190, {"title": form.title if form else button.text, "form_id": button.target_form_id}))
        elif button.action_type == "open_url":
            nodes.append(node(node_id, "link", col, 620 + row * 190, {"title": button.text, "text": "Открыть ссылку", "button_text": "Открыть", "url": button.url or ""}))
        elif button.action_type == "back_to_menu":
            edges.append(edge(f"edge-menu-back-{button.id}", "menu", "menu", button.text, button.row_index, button.sort_order))
            continue
        else:
            nodes.append(node(node_id, "text", col, 620 + row * 190, {"title": button.text, "text": button.content or button.text}))
        edges.append(edge(f"edge-menu-{button.id}", "menu", node_id, button.text, button.row_index, button.sort_order))

    if len(nodes) == 3:
        nodes.append(node("empty-end", "end", 120, 620, {"title": "Финал"}))
        edges.append(edge("edge-menu-end", "menu", "empty-end", "Завершить"))

    return nodes, edges, {"x": 0, "y": 0, "zoom": 0.85}
