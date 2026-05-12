from app.models.session import BotSession
from app.services.variables import get_variable, variable_context


def graph_maps(nodes: list[dict], edges: list[dict]):
    node_by_id = {node["id"]: node for node in nodes if node.get("id")}
    outgoing: dict[str, list[dict]] = {}
    edge_by_id = {}
    for edge in edges:
        if edge.get("id"):
            edge_by_id[edge["id"]] = edge
        outgoing.setdefault(edge.get("source"), []).append(edge)
    return node_by_id, outgoing, edge_by_id


def edge_label(edge: dict) -> str:
    return str(edge.get("label") or (edge.get("data") or {}).get("label") or "Далее")


def edge_row(edge: dict) -> int:
    try:
        return int((edge.get("data") or {}).get("row") or 0)
    except (TypeError, ValueError):
        return 0


def edge_order(edge: dict) -> int:
    try:
        return int((edge.get("data") or {}).get("order") or 0)
    except (TypeError, ValueError):
        return 0


def first_target(outgoing: dict[str, list[dict]], node_id: str) -> str | None:
    edges = outgoing.get(node_id) or []
    return edges[0].get("target") if edges else None


def menu_keyboard(node_edges: list[dict]) -> dict | None:
    rows: dict[int, list[dict]] = {}
    for edge in sorted(node_edges, key=lambda item: (edge_row(item), edge_order(item))):
        if edge.get("id") and edge.get("target"):
            rows.setdefault(edge_row(edge), []).append({"text": edge_label(edge), "callback_data": f"graph:{edge['id']}"})
    keyboard = [rows[index] for index in sorted(rows)]
    return {"inline_keyboard": keyboard} if keyboard else None


def reply_keyboard(node_edges: list[dict], persistent: bool = True) -> dict | None:
    rows: dict[int, list[dict]] = {}
    for edge in sorted(node_edges, key=lambda item: (edge_row(item), edge_order(item))):
        if edge.get("target"):
            rows.setdefault(edge_row(edge), []).append({"text": edge_label(edge)})
    keyboard = [rows[index] for index in sorted(rows)]
    if not keyboard:
        return None
    return {
        "keyboard": keyboard,
        "resize_keyboard": True,
        "one_time_keyboard": not persistent,
        "is_persistent": persistent,
    }


def reply_keyboard_target(node_edges: list[dict], text: str) -> str | None:
    normalized_text = str(text or "").strip().casefold()
    for edge in node_edges:
        if edge_label(edge).strip().casefold() == normalized_text:
            return edge.get("target")
    return None


def _compare(actual, operator: str, expected) -> bool:
    actual_text = str(actual or "").strip()
    expected_text = str(expected or "").strip()
    if operator == "empty":
        return actual_text == ""
    if operator == "not_empty":
        return actual_text != ""
    if operator == "contains":
        return expected_text.casefold() in actual_text.casefold()
    if operator == "greater_than":
        try:
            return float(actual_text) > float(expected_text)
        except (TypeError, ValueError):
            return False
    if operator == "less_than":
        try:
            return float(actual_text) < float(expected_text)
        except (TypeError, ValueError):
            return False
    return actual_text.casefold() == expected_text.casefold()


def condition_target(outgoing: dict[str, list[dict]], node_id: str, session: BotSession, bot=None, tg_user: dict | None = None, node: dict | None = None) -> str | None:
    node_edges = outgoing.get(node_id, [])
    answers_json = session.answers_json or {}
    rules = ((node.get("data") or {}).get("rules") or []) if isinstance(node, dict) else []
    edge_by_id = {edge.get("id"): edge for edge in node_edges if edge.get("id")}
    if rules and bot is not None:
        context = variable_context(bot, tg_user, answers_json)
        for rule in rules:
            variable = str(rule.get("variable") or "").strip()
            edge_id = rule.get("edge_id")
            if not variable or not edge_id or edge_id not in edge_by_id:
                continue
            if _compare(get_variable(context, variable), rule.get("operator") or "equals", rule.get("value") or ""):
                return edge_by_id[edge_id].get("target")
        default_edge_id = (node.get("data") or {}).get("default_edge_id")
        if default_edge_id in edge_by_id:
            return edge_by_id[default_edge_id].get("target")

    answers = answers_json.get("answers") if isinstance(answers_json, dict) and isinstance(answers_json.get("answers"), dict) else dict(answers_json or {})
    last_answer = str(next(reversed(answers.values()), "") if answers else "").strip().lower()
    fallback = None
    for edge in node_edges:
        data = edge.get("data") or {}
        value = str(data.get("condition_value") or "").strip().lower()
        if data.get("default"):
            fallback = edge.get("target")
        elif value and value in last_answer:
            return edge.get("target")
    return fallback or first_target(outgoing, node_id)
