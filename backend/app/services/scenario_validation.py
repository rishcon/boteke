from urllib.parse import urlparse


def is_url(value: str) -> bool:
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

    # Include jump-node targets in reachability traversal
    for node in nodes:
        if node.get("type") == "jump":
            target_id = str((node.get("data") or {}).get("target_node_id") or "")
            if target_id and target_id in node_by_id:
                outgoing.setdefault(str(node.get("id")), []).append({"source": str(node.get("id")), "target": target_id})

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
        if node_type == "link" and not is_url(data.get("url")):
            errors.append("У блока ссылки должен быть корректный URL.")
        if node_type in {"photo", "file"} and not is_url(data.get("url")):
            errors.append("У медиа-блоков должна быть корректная ссылка на файл.")
        if node_type == "card" and not str(data.get("title") or "").strip():
            errors.append("У карточки должен быть заголовок.")
        if node_type == "condition" and len(outgoing.get(node["id"], [])) < 2:
            errors.append("У условия должно быть минимум два выхода.")
        if node_type == "jump" and not data.get("target_node_id"):
            errors.append("У блока 'Перейти к блоку' выберите целевой блок.")

    return list(dict.fromkeys(errors))
