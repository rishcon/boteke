from typing import Literal

from pydantic import BaseModel

ActionType = Literal["open_form", "show_text", "show_cards", "open_url", "back_to_menu"]


class ButtonCreate(BaseModel):
    text: str
    action_type: ActionType
    target_form_id: int | None = None
    content: str | None = None
    url: str | None = None
    row_index: int = 0
    sort_order: int = 0
    is_active: bool = True


class ButtonUpdate(BaseModel):
    text: str | None = None
    action_type: ActionType | None = None
    target_form_id: int | None = None
    content: str | None = None
    url: str | None = None
    row_index: int | None = None
    sort_order: int | None = None
    is_active: bool | None = None


class ButtonOut(BaseModel):
    id: int
    bot_id: int
    text: str
    action_type: ActionType
    target_form_id: int | None
    content: str | None
    url: str | None
    row_index: int
    sort_order: int
    is_active: bool

    model_config = {"from_attributes": True}
