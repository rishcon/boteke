from datetime import datetime
from typing import Literal

from pydantic import BaseModel

QuestionType = Literal["text", "phone", "email", "number", "choice", "datetime"]


class QuestionCreate(BaseModel):
    question_text: str
    question_type: QuestionType = "text"
    variable_key: str | None = None
    options_json: list[str] | None = None
    required: bool = True
    sort_order: int = 0


class QuestionUpdate(BaseModel):
    question_text: str | None = None
    question_type: QuestionType | None = None
    variable_key: str | None = None
    options_json: list[str] | None = None
    required: bool | None = None
    sort_order: int | None = None


class QuestionOut(BaseModel):
    id: int
    form_id: int
    question_text: str
    question_type: QuestionType
    variable_key: str | None
    options_json: list[str] | None
    required: bool
    sort_order: int

    model_config = {"from_attributes": True}


class FormCreate(BaseModel):
    title: str
    description: str | None = None
    intro_message: str | None = None
    success_message: str = "Спасибо! Ваша заявка принята."


class FormUpdate(BaseModel):
    title: str | None = None
    description: str | None = None
    intro_message: str | None = None
    success_message: str | None = None


class FormOut(BaseModel):
    id: int
    bot_id: int
    title: str
    description: str | None
    intro_message: str | None
    success_message: str
    created_at: datetime
    questions: list[QuestionOut] = []

    model_config = {"from_attributes": True}
