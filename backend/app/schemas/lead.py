from datetime import datetime

from pydantic import BaseModel

LEAD_STATUSES = {"new", "in_progress", "completed", "cancelled"}


class LeadStatusUpdate(BaseModel):
    status: str
    comment: str | None = None


class LeadOut(BaseModel):
    id: int
    bot_id: int
    form_id: int | None
    telegram_user_id: int | None
    telegram_username: str | None
    telegram_first_name: str | None
    answers_json: dict
    status: str
    comment: str | None
    created_at: datetime

    model_config = {"from_attributes": True}
