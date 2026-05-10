from datetime import datetime

from pydantic import BaseModel


class BotCreate(BaseModel):
    name: str
    description: str | None = None
    business_type: str | None = None
    language: str = "ru"
    welcome_text: str | None = None


class BotUpdate(BaseModel):
    name: str | None = None
    description: str | None = None
    welcome_text: str | None = None
    language: str | None = None


class BotOut(BaseModel):
    id: int
    name: str
    description: str | None
    business_type: str | None
    language: str
    welcome_text: str | None
    telegram_username: str | None
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class BotConnectToken(BaseModel):
    token: str


class BotConnectResult(BaseModel):
    telegram_username: str
    message: str
