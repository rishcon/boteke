import re
from typing import Any

from app.models.bot import Bot


VARIABLE_RE = re.compile(r"{{\s*([a-zA-Z0-9_.]+)\s*}}")


def answer_buckets(value: Any) -> tuple[dict, dict]:
    if not isinstance(value, dict):
        return {}, {}
    if isinstance(value.get("answers"), dict) or isinstance(value.get("form"), dict):
        return value.get("answers") or {}, value.get("form") or {}
    return value, {}


def variable_context(bot: Bot, tg_user: dict | None, answers_json: Any) -> dict:
    answers, form = answer_buckets(answers_json)
    tg_user = tg_user or {}
    return {
        "user": {
            "first_name": tg_user.get("first_name") or "",
            "username": tg_user.get("username") or "",
            "id": tg_user.get("id") or "",
        },
        "bot": {
            "name": bot.name or "",
            "username": bot.telegram_username or "",
        },
        "form": form,
        "answers": answers,
    }


def get_variable(context: dict, path: str) -> Any:
    current: Any = context
    for part in str(path or "").split("."):
        if isinstance(current, dict):
            current = current.get(part)
        else:
            return ""
    return "" if current is None else current


def render_template(value: Any, bot: Bot, tg_user: dict | None, answers_json: Any) -> Any:
    if not isinstance(value, str):
        return value
    context = variable_context(bot, tg_user, answers_json)
    return VARIABLE_RE.sub(lambda match: str(get_variable(context, match.group(1))), value)


def known_variable_paths(form_keys: set[str]) -> set[str]:
    return {
        "user.first_name",
        "user.username",
        "user.id",
        "bot.name",
        "bot.username",
        *{f"form.{key}" for key in form_keys if key},
    }
