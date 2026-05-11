from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field


class ScenarioPayload(BaseModel):
    nodes: list[dict[str, Any]] = Field(default_factory=list)
    edges: list[dict[str, Any]] = Field(default_factory=list)
    viewport: dict[str, Any] = Field(default_factory=dict)


class ScenarioOut(BaseModel):
    id: int
    bot_id: int
    nodes: list[dict[str, Any]]
    edges: list[dict[str, Any]]
    viewport: dict[str, Any]
    published_at: datetime | None
    updated_at: datetime


class ScenarioPublishResult(ScenarioOut):
    message: str
