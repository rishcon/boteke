from typing import Any, Literal

from pydantic import BaseModel, Field


class AIGenerateRequest(BaseModel):
    prompt: str
    mode: Literal["create", "extend"] = "create"
    nodes: list[dict[str, Any]] = Field(default_factory=list)
    edges: list[dict[str, Any]] = Field(default_factory=list)
    forms: list[dict[str, Any]] = Field(default_factory=list)


class AIApplyRequest(BaseModel):
    draft: dict[str, Any]


class AIBuilderResponse(BaseModel):
    status: Literal["ready", "needs_clarification"]
    summary: str = ""
    questions: list[str] = Field(default_factory=list)
    forms: list[dict[str, Any]] = Field(default_factory=list)
    nodes: list[dict[str, Any]] = Field(default_factory=list)
    edges: list[dict[str, Any]] = Field(default_factory=list)
    warnings: list[str] = Field(default_factory=list)
