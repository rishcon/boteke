from sqlalchemy import Boolean, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class BotButton(Base):
    __tablename__ = "bot_buttons"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    bot_id: Mapped[int] = mapped_column(Integer, ForeignKey("bots.id", ondelete="CASCADE"))
    text: Mapped[str] = mapped_column(String(200))
    # action_type: open_form | show_text | show_cards | open_url | back_to_menu
    action_type: Mapped[str] = mapped_column(String(50))
    target_form_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("forms.id", ondelete="SET NULL"), nullable=True)
    content: Mapped[str | None] = mapped_column(Text, nullable=True)
    url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    row_index: Mapped[int] = mapped_column(Integer, default=0)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)

    bot: Mapped["Bot"] = relationship("Bot", back_populates="buttons")
    target_form: Mapped["Form | None"] = relationship("Form", foreign_keys=[target_form_id])
