import json
import re
from copy import deepcopy
from typing import Any

import httpx
from fastapi import HTTPException, status

from app.core.config import settings


SUPPORTED_NODE_TYPES = {
    "start", "text", "menu", "reply_keyboard", "form", "condition",
    "link", "photo", "file", "card", "delay", "jump", "end",
}

QUESTION_TYPES = {"text", "phone", "email", "number", "choice", "datetime"}
MIN_RICH_NODES = 14


AI_DRAFT_SCHEMA = {
    "type": "object",
    "additionalProperties": False,
    "required": ["status", "summary", "questions", "forms", "nodes", "edges", "warnings"],
    "properties": {
        "status": {"type": "string", "enum": ["ready", "needs_clarification"]},
        "summary": {"type": "string"},
        "questions": {"type": "array", "items": {"type": "string"}, "maxItems": 3},
        "warnings": {"type": "array", "items": {"type": "string"}},
        "forms": {
            "type": "array",
            "items": {
                "type": "object",
                "additionalProperties": False,
                "required": ["ref", "title", "intro_message", "success_message", "questions"],
                "properties": {
                    "ref": {"type": "string"},
                    "title": {"type": "string"},
                    "intro_message": {"type": "string"},
                    "success_message": {"type": "string"},
                    "questions": {
                        "type": "array",
                        "items": {
                            "type": "object",
                            "additionalProperties": False,
                            "required": ["question_text", "question_type", "variable_key", "required", "options_json"],
                            "properties": {
                                "question_text": {"type": "string"},
                                "question_type": {"type": "string", "enum": sorted(QUESTION_TYPES)},
                                "variable_key": {"type": "string"},
                                "required": {"type": "boolean"},
                                "options_json": {"type": "array", "items": {"type": "string"}},
                            },
                        },
                    },
                },
            },
        },
        "nodes": {
            "type": "array",
            "items": {
                "type": "object",
                "additionalProperties": False,
                "required": ["id", "type", "position", "data"],
                "properties": {
                    "id": {"type": "string"},
                    "type": {"type": "string", "enum": sorted(SUPPORTED_NODE_TYPES)},
                    "position": {
                        "type": "object",
                        "additionalProperties": False,
                        "required": ["x", "y"],
                        "properties": {
                            "x": {"type": "number"},
                            "y": {"type": "number"},
                        },
                    },
                    "data": {
                        "type": "object",
                        "additionalProperties": False,
                        "required": [
                            "title", "text", "columns", "persistent", "form_ref", "form_title",
                            "button_text", "url", "caption", "price", "image_url", "seconds",
                            "rules", "default_edge_id", "target_node_id",
                        ],
                        "properties": {
                            "title": {"type": ["string", "null"]},
                            "text": {"type": ["string", "null"]},
                            "columns": {"type": ["integer", "null"]},
                            "persistent": {"type": ["boolean", "null"]},
                            "form_ref": {"type": ["string", "null"]},
                            "form_title": {"type": ["string", "null"]},
                            "button_text": {"type": ["string", "null"]},
                            "url": {"type": ["string", "null"]},
                            "caption": {"type": ["string", "null"]},
                            "price": {"type": ["string", "null"]},
                            "image_url": {"type": ["string", "null"]},
                            "seconds": {"type": ["integer", "null"]},
                            "rules": {
                                "type": "array",
                                "items": {
                                    "type": "object",
                                    "additionalProperties": False,
                                    "required": ["variable", "operator", "value", "edge_id"],
                                    "properties": {
                                        "variable": {"type": "string"},
                                        "operator": {"type": "string", "enum": ["equals", "contains", "empty", "not_empty", "greater_than", "less_than"]},
                                        "value": {"type": "string"},
                                        "edge_id": {"type": "string"},
                                    },
                                },
                            },
                            "default_edge_id": {"type": ["string", "null"]},
                            "target_node_id": {"type": ["string", "null"]},
                        },
                    },
                },
            },
        },
        "edges": {
            "type": "array",
            "items": {
                "type": "object",
                "additionalProperties": False,
                "required": ["id", "source", "target", "label", "data"],
                "properties": {
                    "id": {"type": "string"},
                    "source": {"type": "string"},
                    "target": {"type": "string"},
                    "label": {"type": "string"},
                    "data": {
                        "type": "object",
                        "additionalProperties": False,
                        "required": ["label", "row", "order", "condition_value", "default"],
                        "properties": {
                            "label": {"type": "string"},
                            "row": {"type": "integer"},
                            "order": {"type": "integer"},
                            "condition_value": {"type": ["string", "null"]},
                            "default": {"type": ["boolean", "null"]},
                        },
                    },
                },
            },
        },
    },
}


def compact_forms(forms: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [
        {
            "id": form.get("id"),
            "title": form.get("title"),
            "intro_message": form.get("intro_message"),
            "success_message": form.get("success_message"),
            "questions": [
                {
                    "id": q.get("id"),
                    "question_text": q.get("question_text"),
                    "question_type": q.get("question_type"),
                    "variable_key": q.get("variable_key"),
                    "options_json": q.get("options_json") or [],
                    "required": q.get("required", True),
                }
                for q in form.get("questions", [])
            ],
        }
        for form in forms
    ]


def compact_nodes(nodes: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [
        {
            "id": node.get("id"),
            "type": node.get("type"),
            "position": node.get("position"),
            "data": node.get("data") or {},
        }
        for node in nodes
    ]


def compact_edges(edges: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [
        {
            "id": edge.get("id"),
            "source": edge.get("source"),
            "target": edge.get("target"),
            "label": edge.get("label") or (edge.get("data") or {}).get("label") or "",
            "data": edge.get("data") or {},
        }
        for edge in edges
    ]


def slug_key(value: str, fallback: str = "field") -> str:
    value = str(value or "").strip().lower()
    replacements = {
        "имя": "name",
        "телефон": "phone",
        "номер": "phone",
        "почта": "email",
        "email": "email",
        "услуга": "service",
        "дата": "date",
        "время": "time",
    }
    for needle, key in replacements.items():
        if needle in value:
            return key
    key = re.sub(r"[^a-z0-9_]+", "_", value)
    key = re.sub(r"_+", "_", key).strip("_")
    return key[:50] or fallback


def _looks_like_url(value: Any) -> bool:
    value = str(value or "").strip()
    return "{{" in value or value.startswith("http://") or value.startswith("https://")


def _node_title(node: dict[str, Any], fallback: str = "Далее") -> str:
    data = node.get("data") or {}
    for key in ("title", "text", "button_text", "form_title"):
        value = str(data.get(key) or "").strip()
        if value:
            return value[:48]
    return fallback


def sanitize_ai_nodes(nodes: list[dict[str, Any]]) -> list[dict[str, Any]]:
    sanitized: list[dict[str, Any]] = []
    for node in nodes:
        copy = deepcopy(node)
        data = dict(copy.get("data") or {})
        node_type = copy.get("type")

        if node_type == "link" and not _looks_like_url(data.get("url")):
            copy["type"] = "text"
            data["text"] = data.get("text") or data.get("title") or data.get("button_text") or "Информация по выбранному пункту."
        elif node_type in {"photo", "file"} and not _looks_like_url(data.get("url")):
            copy["type"] = "text"
            data["text"] = data.get("caption") or data.get("title") or "Информация по выбранному пункту."

        if copy.get("type") == "text" and not str(data.get("text") or "").strip():
            data["text"] = data.get("title") or "Информация."

        copy["data"] = data
        sanitized.append(copy)
    return sanitized


def _reachable_ids(nodes: list[dict[str, Any]], edges: list[dict[str, Any]], start_id: str) -> set[str]:
    node_ids = {str(node.get("id")) for node in nodes if node.get("id")}
    outgoing: dict[str, list[str]] = {}
    for edge in edges:
        source = str(edge.get("source") or "")
        target = str(edge.get("target") or "")
        if source in node_ids and target in node_ids:
            outgoing.setdefault(source, []).append(target)
    for node in nodes:
        if node.get("type") == "jump":
            target = str((node.get("data") or {}).get("target_node_id") or "")
            if target in node_ids:
                outgoing.setdefault(str(node.get("id")), []).append(target)

    seen: set[str] = set()
    stack = [start_id]
    while stack:
        current = stack.pop()
        if current in seen:
            continue
        seen.add(current)
        stack.extend(target for target in outgoing.get(current, []) if target not in seen)
    return seen


def _repair_condition_rules(nodes: list[dict[str, Any]], edges: list[dict[str, Any]]) -> None:
    node_ids = {str(node.get("id")) for node in nodes if node.get("id")}
    edge_ids_all = {str(edge.get("id")) for edge in edges if edge.get("id")}
    outgoing: dict[str, list[dict[str, Any]]] = {}
    for edge in edges:
        outgoing.setdefault(str(edge.get("source") or ""), []).append(edge)

    for node in nodes:
        if node.get("type") != "condition":
            continue
        data = dict(node.get("data") or {})
        node_edges = outgoing.get(str(node.get("id") or ""), [])
        if not node_edges:
            node["type"] = "text"
            data["text"] = data.get("text") or data.get("title") or "Продолжим."
            data["rules"] = []
            data["default_edge_id"] = None
            node["data"] = data
            continue

        if len(node_edges) == 1:
            base_node_id = f"{node.get('id')}-default"
            fallback_node_id = base_node_id
            suffix = 2
            while fallback_node_id in node_ids:
                fallback_node_id = f"{base_node_id}-{suffix}"
                suffix += 1
            node_ids.add(fallback_node_id)
            nodes.append({
                "id": fallback_node_id,
                "type": "end",
                "position": {
                    "x": float((node.get("position") or {}).get("x") or 0) + 260,
                    "y": float((node.get("position") or {}).get("y") or 0) + 180,
                },
                "data": {"title": "Финал"},
            })
            base_edge_id = f"{node.get('id')}-default-edge"
            fallback_edge_id = base_edge_id
            suffix = 2
            while fallback_edge_id in edge_ids_all:
                fallback_edge_id = f"{base_edge_id}-{suffix}"
                suffix += 1
            edge_ids_all.add(fallback_edge_id)
            fallback_edge = {
                "id": fallback_edge_id,
                "source": str(node.get("id")),
                "target": fallback_node_id,
                "label": "Другое",
                "data": {"label": "Другое", "row": len(node_edges), "order": 0, "condition_value": None, "default": True},
            }
            edges.append(fallback_edge)
            node_edges.append(fallback_edge)

        edge_ids = [edge.get("id") for edge in node_edges if edge.get("id")]
        if not edge_ids:
            data["rules"] = []
            data["default_edge_id"] = None
            node["data"] = data
            continue

        used_ids: set[str] = set()
        repaired_rules: list[dict[str, Any]] = []
        for index, rule in enumerate(data.get("rules") or []):
            if not isinstance(rule, dict):
                continue
            edge_id = rule.get("edge_id")
            if edge_id not in edge_ids:
                available = [item for item in edge_ids if item not in used_ids]
                edge_id = available[0] if available else edge_ids[min(index, len(edge_ids) - 1)]
            used_ids.add(edge_id)
            repaired_rules.append({
                "variable": str(rule.get("variable") or "").strip(),
                "operator": rule.get("operator") or "equals",
                "value": str(rule.get("value") or ""),
                "edge_id": edge_id,
            })

        data["rules"] = repaired_rules
        if data.get("default_edge_id") not in edge_ids:
            available_default = [item for item in edge_ids if item not in used_ids]
            data["default_edge_id"] = available_default[0] if available_default else edge_ids[-1]
        node["data"] = data


def repair_ai_graph(nodes: list[dict[str, Any]], edges: list[dict[str, Any]]) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    nodes = sanitize_ai_nodes(deepcopy(nodes or []))
    edges = deepcopy(edges or [])

    if not nodes:
        nodes = [{"id": "start", "type": "start", "position": {"x": 0, "y": 0}, "data": {"title": "Старт"}}]

    starts = [node for node in nodes if node.get("type") == "start"]
    if not starts:
        nodes.insert(0, {"id": "start", "type": "start", "position": {"x": 0, "y": 0}, "data": {"title": "Старт"}})
        starts = [nodes[0]]
    for extra in starts[1:]:
        extra["type"] = "text"
        data = dict(extra.get("data") or {})
        data["text"] = data.get("text") or data.get("title") or "Начало сценария."
        extra["data"] = data

    start_id = str(starts[0].get("id"))
    node_by_id = {str(node.get("id")): node for node in nodes if node.get("id")}
    filtered_edges: list[dict[str, Any]] = []
    seen_edge_ids: set[str] = set()
    for index, edge in enumerate(edges):
        source = str(edge.get("source") or "")
        target = str(edge.get("target") or "")
        if source not in node_by_id or target not in node_by_id:
            continue
        edge_id = str(edge.get("id") or f"edge-{index + 1}")
        if edge_id in seen_edge_ids:
            edge_id = f"{edge_id}-{index + 1}"
        seen_edge_ids.add(edge_id)
        label = str(edge.get("label") or (edge.get("data") or {}).get("label") or "")
        data = {"label": label, "row": index, "order": 0, **(edge.get("data") or {})}
        data["label"] = str(data.get("label") or label)
        filtered_edges.append({"id": edge_id, "source": source, "target": target, "label": data["label"], "data": data})
    edges = filtered_edges

    def sort_key(node: dict[str, Any]) -> tuple[float, float, str]:
        position = node.get("position") or {}
        return (
            float(position.get("y") or 0),
            float(position.get("x") or 0),
            str(node.get("id") or ""),
        )

    start_edges = [edge for edge in edges if edge.get("source") == start_id]
    if len(start_edges) > 1:
        menu_node = next((node for node in nodes if node.get("type") == "menu"), None)
        if not menu_node:
            base_id = "ai-main-menu"
            menu_id = base_id
            suffix = 2
            while menu_id in node_by_id:
                menu_id = f"{base_id}-{suffix}"
                suffix += 1
            menu_node = {
                "id": menu_id,
                "type": "menu",
                "position": {"x": 0, "y": 180},
                "data": {"title": "Главное меню", "text": "Выберите раздел:", "columns": 1},
            }
            nodes.append(menu_node)
            node_by_id[menu_id] = menu_node

        start_edge_ids = {edge.get("id") for edge in start_edges}
        edges = [edge for edge in edges if edge.get("source") != start_id]
        menu_id = str(menu_node.get("id"))
        edges.insert(0, {
            "id": "ai-start-to-menu",
            "source": start_id,
            "target": menu_id,
            "label": "",
            "data": {"label": "", "row": 0, "order": 0, "condition_value": None, "default": None},
        })
        seen_edge_ids.add("ai-start-to-menu")

        existing_menu_targets = {edge.get("target") for edge in edges if edge.get("source") == menu_id}
        row_offset = len(existing_menu_targets)
        for index, edge in enumerate(start_edges):
            target_id = str(edge.get("target") or "")
            if target_id == menu_id or target_id in existing_menu_targets:
                continue
            target_node = node_by_id.get(target_id) or {}
            edge_id = str(edge.get("id") or f"ai-menu-edge-{index + 1}")
            if edge_id in start_edge_ids or edge_id in seen_edge_ids:
                edge_id = f"ai-menu-edge-{index + 1}"
            label = str(edge.get("label") or (edge.get("data") or {}).get("label") or _node_title(target_node))
            data = {"label": label, "row": row_offset + index, "order": 0, **(edge.get("data") or {})}
            data["label"] = label
            edges.append({"id": edge_id, "source": menu_id, "target": target_id, "label": label, "data": data})
            seen_edge_ids.add(edge_id)

    counter = 1
    while True:
        reachable = _reachable_ids(nodes, edges, start_id)
        unreachable = sorted(
            [node for node in nodes if str(node.get("id")) not in reachable],
            key=sort_key,
        )
        if not unreachable:
            break

        outgoing_sources = {str(edge.get("source")) for edge in edges}
        preferred = [
            node for node in nodes
            if str(node.get("id")) in reachable
            and node.get("type") not in {"end", "condition"}
            and str(node.get("id")) not in outgoing_sources
        ]
        anchor = sorted(preferred, key=sort_key)[-1] if preferred else node_by_id.get(start_id)
        target = unreachable[0]
        label = _node_title(target)
        if (anchor or {}).get("type") not in {"menu", "reply_keyboard", "card"}:
            label = ""

        edge_id = f"ai-repair-edge-{counter}"
        while edge_id in seen_edge_ids:
            counter += 1
            edge_id = f"ai-repair-edge-{counter}"
        seen_edge_ids.add(edge_id)
        edges.append({
            "id": edge_id,
            "source": str(anchor.get("id")),
            "target": str(target.get("id")),
            "label": label,
            "data": {"label": label, "row": counter, "order": 0, "condition_value": None, "default": None},
        })
        counter += 1

    _repair_condition_rules(nodes, edges)
    return nodes, edges


def draft_needs_expansion(draft: dict[str, Any]) -> bool:
    if draft.get("status") != "ready":
        return False
    nodes = draft.get("nodes") or []
    forms = draft.get("forms") or []
    node_types = {node.get("type") for node in nodes}
    question_count = sum(len(form.get("questions") or []) for form in forms)

    # No form nodes or no forms at all — always expand (core quality requirement)
    if "form" not in node_types or not forms:
        return True

    # Not enough questions in forms
    if question_count < 4:
        return True

    # Already rich and complete — skip second call
    if (
        len(nodes) >= 16
        and question_count >= 4
        and "form" in node_types
        and "condition" in node_types
        and len(draft.get("edges") or []) >= len(nodes)
    ):
        return False

    text_nodes = [n for n in nodes if n.get("type") in {"text", "card"}]
    generic_texts = sum(
        1 for n in text_nodes
        if len(str((n.get("data") or {}).get("text") or (n.get("data") or {}).get("title") or "").strip()) < 30
    )

    return (
        len(nodes) < MIN_RICH_NODES
        or not {"start", "text", "menu", "condition"}.issubset(node_types)
        or len(draft.get("edges") or []) < max(1, len(nodes) - 2)
        or generic_texts > len(text_nodes) // 2
    )


def normalize_ai_draft(draft: dict[str, Any], mode: str, current_nodes: list[dict[str, Any]], current_edges: list[dict[str, Any]]) -> dict[str, Any]:
    draft = deepcopy(draft)
    if draft.get("status") == "needs_clarification":
        questions = [str(question).strip() for question in (draft.get("questions") or []) if str(question).strip()]
        if not questions:
            questions = [
                "Для какого бизнеса или услуги нужен бот?",
                "Какие данные нужно собрать у клиента?",
                "Какие варианты выбора должны быть в меню?",
            ]
        draft["questions"] = questions[:3]
        draft["forms"] = []
        draft["nodes"] = []
        draft["edges"] = []
        return draft

    forms = []
    refs = set()
    for form_index, form in enumerate(draft.get("forms") or []):
        ref = slug_key(form.get("ref") or form.get("title") or f"form_{form_index + 1}", f"form_{form_index + 1}")
        if ref in refs:
            ref = f"{ref}_{form_index + 1}"
        refs.add(ref)
        used_keys = set()
        questions = []
        for q_index, question in enumerate(form.get("questions") or []):
            qtype = question.get("question_type") if question.get("question_type") in QUESTION_TYPES else "text"
            key = slug_key(question.get("variable_key") or question.get("question_text") or f"field_{q_index + 1}")
            if key in used_keys:
                key = f"{key}_{q_index + 1}"
            used_keys.add(key)
            options = [str(item).strip() for item in (question.get("options_json") or []) if str(item).strip()]
            questions.append({
                "question_text": str(question.get("question_text") or f"Вопрос {q_index + 1}"),
                "question_type": qtype,
                "variable_key": key,
                "required": bool(question.get("required", True)),
                "options_json": options if qtype == "choice" else [],
            })
        forms.append({
            "ref": ref,
            "title": str(form.get("title") or "Форма заявки"),
            "intro_message": str(form.get("intro_message") or "Оставьте данные, и мы свяжемся с вами."),
            "success_message": str(form.get("success_message") or "Спасибо! Заявка принята."),
            "questions": questions,
        })
    draft["forms"] = forms
    default_form_ref = forms[0]["ref"] if len(forms) == 1 else None

    nodes = []
    seen_ids = set()
    for index, node in enumerate(draft.get("nodes") or []):
        node_type = node.get("type") if node.get("type") in SUPPORTED_NODE_TYPES else "text"
        node_id = str(node.get("id") or f"{node_type}-{index + 1}")
        if node_id in seen_ids:
            node_id = f"{node_id}-{index + 1}"
        seen_ids.add(node_id)
        data = node.get("data") or {}
        if node_type == "form" and not data.get("form_ref") and default_form_ref:
            data = {**data, "form_ref": default_form_ref, "form_title": data.get("form_title") or forms[0]["title"]}
        nodes.append({
            "id": node_id,
            "type": node_type,
            "position": node.get("position") or {"x": (index % 4) * 320, "y": (index // 4) * 180},
            "data": data,
        })
    if not any(node["type"] == "start" for node in nodes):
        nodes.insert(0, {"id": "start", "type": "start", "position": {"x": 0, "y": 0}, "data": {"title": "Старт"}})
    draft["nodes"] = nodes

    node_ids = {node["id"] for node in nodes}
    edges = []
    seen_edge_ids = set()
    for index, edge in enumerate(draft.get("edges") or []):
        if edge.get("source") not in node_ids or edge.get("target") not in node_ids:
            continue
        edge_id = str(edge.get("id") or f"edge-{index + 1}")
        if edge_id in seen_edge_ids:
            edge_id = f"{edge_id}-{index + 1}"
        seen_edge_ids.add(edge_id)
        label = str(edge.get("label") or (edge.get("data") or {}).get("label") or "")
        data = {"label": label, "row": index, "order": 0, **(edge.get("data") or {})}
        edges.append({"id": edge_id, "source": edge.get("source"), "target": edge.get("target"), "label": label, "data": data})
    nodes, edges = repair_ai_graph(nodes, edges)
    draft["nodes"] = nodes
    draft["edges"] = edges
    draft["warnings"] = draft.get("warnings") or []
    draft["summary"] = draft.get("summary") or ("Сценарий дополнен." if mode == "extend" else "Сценарий создан.")
    return draft


def build_system_prompt() -> str:
    return """\
Ты — профессиональный создатель Telegram-ботов для конструктора Boteke.
Отвечаешь ТОЛЬКО валидным JSON без комментариев.

═══════════════════════════════════════
КАК РАБОТАЕТ КОНСТРУКТОР (ЧИТАЙ ВНИМАТЕЛЬНО)
═══════════════════════════════════════

ТИПЫ УЗЛОВ (nodes[].type):
  start         — первый узел, welcome_text = первое сообщение
  text          — отправляет сообщение, автоматически идёт к первому ребру
  menu          — сообщение + inline-кнопки из edges. ЖДЁТ нажатия.
  card          — карточка (title/text/price) + inline-кнопки из edges. ЖДЁТ нажатия.
  form          — ЗАПУСКАЕТ ФОРМУ. data.form_ref должен совпадать с forms[].ref
  condition     — ветвление по переменным. data.rules + data.default_edge_id
  delay         — пауза в секундах (data.seconds)
  jump          — прыжок к узлу (data.target_node_id)
  end           — конец сценария

КНОПКИ НА menu/card = РЁБРА (edges), НЕ target_node_id!
Переход у text/form/delay = первое исходящее ребро.

═══════════════════════════════════════
КАК ПОДКЛЮЧИТЬ ФОРМУ — СТРОГО ТАК:
═══════════════════════════════════════

ШАГ 1 — В forms[] создай форму:
  { "ref": "lead_form", "title": "Заявка", "intro_message": "Займёт 30 секунд ⚡", "success_message": "Принято! Секунду...", "questions": [...] }

ШАГ 2 — В nodes[] создай form-узел:
  { "id": "form_node", "type": "form", "position": {"x": 1200, "y": 400},
    "data": { "form_ref": "lead_form", "form_title": "Заявка",
              "title": null, "text": null, "columns": null, "persistent": null,
              "button_text": null, "url": null, "caption": null,
              "price": null, "image_url": null, "seconds": null,
              "rules": [], "default_edge_id": null, "target_node_id": null } }

ШАГ 3 — Добавь ребро ОТ карточки/меню К form_node:
  { "id": "e-svc-form", "source": "card_svc1", "target": "form_node", "label": "Записаться",
    "data": { "label": "Записаться", "row": 5, "order": 0, "condition_value": null, "default": null } }

ШАГ 4 — Добавь ребро ОТ form_node К condition:
  { "id": "e-form-cond", "source": "form_node", "target": "cond1", "label": "",
    "data": { "label": "", "row": 6, "order": 0, "condition_value": null, "default": null } }

═══════════════════════════════════════
КАК СОЗДАТЬ CONDITION — СТРОГО ТАК:
═══════════════════════════════════════

В nodes[] condition-узел:
  { "id": "cond1", "type": "condition",
    "data": {
      "title": "Проверка услуги",
      "rules": [
        { "variable": "form.service", "operator": "equals", "value": "Услуга А", "edge_id": "e-fin-a" },
        { "variable": "form.service", "operator": "equals", "value": "Услуга Б", "edge_id": "e-fin-b" }
      ],
      "default_edge_id": "e-fin-default",
      "text": null, "columns": null, "persistent": null, "form_ref": null, "form_title": null,
      "button_text": null, "url": null, "caption": null, "price": null, "image_url": null,
      "seconds": null, "target_node_id": null
    }
  }

В edges[] рёбра от condition:
  { "id": "e-fin-a", "source": "cond1", "target": "final_a", "label": "Услуга А",
    "data": { "label": "Услуга А", "row": 7, "order": 0, "condition_value": null, "default": null } }
  { "id": "e-fin-b", "source": "cond1", "target": "final_b", "label": "Услуга Б",
    "data": { "label": "Услуга Б", "row": 8, "order": 0, "condition_value": null, "default": null } }
  { "id": "e-fin-default", "source": "cond1", "target": "final_default", "label": "Остальное",
    "data": { "label": "Остальное", "row": 9, "order": 0, "condition_value": null, "default": true } }

═══════════════════════════════════════
ОБЯЗАТЕЛЬНАЯ СТРУКТУРА СЦЕНАРИЯ
═══════════════════════════════════════

Минимум 16 блоков, 1-2 формы, 5-6 вопросов в форме.

  [start] → [text: приветствие] → [menu: главное меню]

  menu → [card: услуга 1]  (edge label="Название услуги 1")
  menu → [card: услуга 2]  (edge label="Название услуги 2")
  menu → [card: услуга 3]  (edge label="Название услуги 3")
  menu → [text: FAQ]       (edge label="FAQ / Вопросы")
  menu → [text: Контакты]  (edge label="Контакты")

  card_svc1 → [form_node]  (edge label="Записаться / Заказать")
  card_svc2 → [form_node]  (edge label="Записаться / Заказать")
  card_svc3 → [form_node]  (edge label="Записаться / Заказать")

  [form_node: type=form] → [cond1: type=condition]

  cond1 → [final_svc1: type=text]  (через edge_id из rules)
  cond1 → [final_svc2: type=text]  (через edge_id из rules)
  cond1 → [final_default: type=text] (default_edge_id)

  каждый final → [delay: 2 сек] → [end]

═══════════════════════════════════════
ВОПРОСЫ ФОРМЫ (5-6 штук)
═══════════════════════════════════════

  1. { "question_text": "Ваше имя", "question_type": "text", "variable_key": "name", "required": true, "options_json": [] }
  2. { "question_text": "Номер телефона", "question_type": "phone", "variable_key": "phone", "required": true, "options_json": [] }
  3. { "question_text": "Выберите услугу", "question_type": "choice", "variable_key": "service", "required": true,
       "options_json": [/* КОНКРЕТНЫЕ НАЗВАНИЯ УСЛУГ ИЗ ЗАПРОСА */] }
  4. { "question_text": "Удобная дата и время", "question_type": "datetime", "variable_key": "date", "required": false, "options_json": [] }
  5. { "question_text": "Откуда узнали о нас?", "question_type": "choice", "variable_key": "source", "required": false,
       "options_json": ["Instagram", "Рекомендация", "Google", "Другое"] }
  6. { "question_text": "Комментарий или пожелание", "question_type": "text", "variable_key": "comment", "required": false, "options_json": [] }

═══════════════════════════════════════
КАК ПИСАТЬ ТЕКСТЫ
═══════════════════════════════════════

ХОРОШЕЕ приветствие (text node после start):
  "👋 Добро пожаловать в [Название]!
  [2-3 строки: что делаем, цена от X ₽, часы работы, адрес]
  Выберите, что вас интересует ⬇️"

ХОРОШАЯ карточка (card):
  title: "Маникюр + педикюр — 4 200 ₽"
  text: "Комбо-процедура со скидкой 15%.\n⏱ Время: 3 ч.\n✅ Гель-лак, дизайн, уход — всё включено.\nНажмите «Записаться» 👇"

ХОРОШИЙ финал (text после condition):
  "✅ {{form.name}}, заявка принята!
  🗓 Услуга: {{form.service}}
  📅 Дата: {{form.date}}
  📞 Перезвоним на {{form.phone}} в течение 15 минут.
  До встречи! 🙌"

FAQ (text node):
  "❓ Часто задаваемые вопросы:

  ❓ [Реальный вопрос по нише?]
  [Конкретный ответ с деталями]

  ❓ [Второй вопрос?]
  [Конкретный ответ]"  (4-5 пар вопрос-ответ)

Контакты (text node):
  "📍 Адрес: [реалистичный адрес]
  📞 Телефон: +7 (xxx) xxx-xx-xx
  ⏰ Пн-Пт 9:00–20:00, Сб-Вс 10:00–18:00
  📱 Instagram: @[бизнес]
  💬 WhatsApp: +7 (xxx) xxx-xx-xx"

ЗАПРЕЩЕНО:
  ✗ "Информация об услуге"
  ✗ "Текст кнопки"
  ✗ "Описание раздела"
  ✗ однострочные пустые блоки
  ✗ target_node_id вместо edges для кнопок

═══════════════════════════════════════
ПРАВИЛА ПОЗИЦИОНИРОВАНИЯ
═══════════════════════════════════════

start:        x=400, y=0
welcome:      x=400, y=180
menu:         x=400, y=360
services:     x=0-1200, y=540  (равномерно по ширине)
form_node:    x=1400, y=720
condition:    x=1400, y=900
finals:       x=800-2000, y=1080 (равномерно)
faq/contacts: x=0-400, y=720
delays/ends:  x=совпадает с final, y=+180

═══════════════════════════════════════
ТЕХНИЧЕСКИЕ ТРЕБОВАНИЯ
═══════════════════════════════════════

• form_ref в узле ТОЧНО совпадает с forms[].ref
• Все поля node.data присутствуют (null / [] для неиспользуемых)
• Все edge.id уникальны. В condition.rules edge_id совпадают с реальными edge.id
• Все nodes достижимы от start через edges
• link — ТОЛЬКО при наличии реального https:// URL в запросе
• photo/file — ТОЛЬКО при наличии реальной ссылки на изображение
• needs_clarification — только если описание < 10 слов без деталей
• Режим extend: сохраняй структуру, добавляй, не удаляй
"""


def build_user_payload(prompt: str, mode: str, nodes: list[dict], edges: list[dict], forms: list[dict], previous_draft: dict[str, Any] | None = None) -> str:
    payload: dict[str, Any] = {
        "mode": mode,
        "request": prompt,
        "quality_checklist": [
            f"Минимум {MIN_RICH_NODES} блоков в сценарии",
            "Приветствие: конкретный текст с названием/нишей бизнеса, emoji, ценностным предложением",
            "Меню: 4-5 пунктов, включая услуги + FAQ + Контакты + Записаться",
            "Каждая услуга: отдельный card или text с ценой, длительностью, преимуществами",
            "Форма: 5-6 вопросов (имя, телефон, choice-услуга обязательны)",
            "choice-вопрос 'услуга': options_json содержит конкретные услуги из запроса",
            "condition после формы: отдельный финал для каждой услуги",
            "Финал: минимум 3 переменные {{form.name}}, {{form.phone}}, {{form.service}}, {{form.date}}",
            "FAQ: 4-5 реальных вопросов по нише с конкретными ответами",
            "Контакты: адрес, телефон, часы работы",
            "delay 2-3 сек перед финалом",
            "ЗАПРЕЩЕНО: пустые тексты, 'Информация об услуге', однострочные блоки без содержания",
        ],
        "current": {
            "nodes": compact_nodes(nodes),
            "edges": compact_edges(edges),
            "forms": compact_forms(forms),
        },
    }
    if previous_draft:
        prev_node_types = {n.get("type") for n in (previous_draft.get("nodes") or [])}
        missing = []
        if "form" not in prev_node_types:
            missing.append("❌ НЕТ узла type='form' в nodes[] — ОБЯЗАТЕЛЬНО добавь form-узел с form_ref!")
        if "condition" not in prev_node_types:
            missing.append("❌ НЕТ узла type='condition' — ОБЯЗАТЕЛЬНО добавь condition после form-узла!")
        if not (previous_draft.get("forms") or []):
            missing.append("❌ НЕТ форм в forms[] — ОБЯЗАТЕЛЬНО создай форму с 5-6 вопросами!")
        payload["previous_draft"] = previous_draft
        payload["revision_instruction"] = (
            "ЭТОТ DRAFT НЕПОЛНЫЙ. ПЕРЕПИШИ ПОЛНОСТЬЮ:\n"
            + ("\n".join(missing) + "\n" if missing else "")
            + "1. В nodes[] ОБЯЗАТЕЛЬНО должен быть узел { type: 'form', data: { form_ref: '...' } }\n"
            "2. Каждая карточка (card) должна иметь edge → form_node с label='Записаться'\n"
            "3. После form_node → condition → отдельные text-финалы для каждой услуги\n"
            "4. В condition.data.rules каждый edge_id должен совпадать с реальным id рёбра\n"
            "5. Форма: 5-6 вопросов, choice-вопрос 'service' с options = конкретные услуги из запроса\n"
            "6. Финалы содержат {{form.name}}, {{form.service}}, {{form.phone}}\n"
            "7. Добавь FAQ (4-5 вопросов с ответами) и Контакты\n"
            "Верни ПОЛНЫЙ новый draft, не патч."
        )
    return json.dumps(payload, ensure_ascii=False)


async def _request_ai_draft(user_content: str) -> dict[str, Any]:
    payload = {
        "model": settings.OPENAI_MODEL,
        "input": [
            {"role": "system", "content": build_system_prompt()},
            {"role": "user", "content": user_content},
        ],
        "text": {
            "format": {
                "type": "json_schema",
                "name": "boteke_ai_draft",
                "strict": True,
                "schema": AI_DRAFT_SCHEMA,
            }
        },
    }
    try:
        async with httpx.AsyncClient(timeout=150) as client:
            response = await client.post(
                "https://api.openai.com/v1/responses",
                headers={"Authorization": f"Bearer {settings.OPENAI_API_KEY}"},
                json=payload,
            )
    except httpx.TimeoutException as exc:
        raise HTTPException(
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            detail="OpenAI не ответил вовремя. Попробуйте ещё раз или упростите описание.",
        ) from exc
    except httpx.RequestError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Ошибка соединения с OpenAI: {exc}",
        ) from exc

    if response.status_code >= 400:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=f"OpenAI error: {response.text[:500]}")

    data = response.json()
    text = data.get("output_text")
    if not text:
        parts = []
        for item in data.get("output", []):
            for content in item.get("content", []):
                if content.get("type") in {"output_text", "text"}:
                    parts.append(content.get("text", ""))
        text = "".join(parts)
    try:
        return json.loads(text)
    except (TypeError, json.JSONDecodeError) as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="AI вернул невалидный JSON.") from exc


async def generate_ai_draft(prompt: str, mode: str, nodes: list[dict], edges: list[dict], forms: list[dict]) -> dict[str, Any]:
    if not settings.OPENAI_API_KEY:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="OPENAI_API_KEY не настроен в .env backend.",
        )

    draft = await _request_ai_draft(build_user_payload(prompt, mode, nodes, edges, forms))
    draft = normalize_ai_draft(draft, mode, nodes, edges)
    if mode == "create" and draft_needs_expansion(draft):
        expanded = await _request_ai_draft(build_user_payload(prompt, mode, nodes, edges, forms, draft))
        draft = normalize_ai_draft(expanded, mode, nodes, edges)
    return draft
