from datetime import datetime, timezone

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text, Boolean, JSON
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class Form(Base):
    __tablename__ = "forms"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    bot_id: Mapped[int] = mapped_column(Integer, ForeignKey("bots.id", ondelete="CASCADE"))
    title: Mapped[str] = mapped_column(String(200))
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    intro_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    success_message: Mapped[str] = mapped_column(Text, default="Спасибо! Ваша заявка принята.")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    bot: Mapped["Bot"] = relationship("Bot", back_populates="forms")
    questions: Mapped[list["FormQuestion"]] = relationship("FormQuestion", back_populates="form", cascade="all, delete-orphan", order_by="FormQuestion.sort_order")


class FormQuestion(Base):
    __tablename__ = "form_questions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    form_id: Mapped[int] = mapped_column(Integer, ForeignKey("forms.id", ondelete="CASCADE"))
    question_text: Mapped[str] = mapped_column(Text)
    # question_type: text | phone | choice | datetime | comment
    question_type: Mapped[str] = mapped_column(String(50), default="text")
    variable_key: Mapped[str | None] = mapped_column(String(100), nullable=True)
    options_json: Mapped[list | None] = mapped_column(JSON, nullable=True)
    required: Mapped[bool] = mapped_column(Boolean, default=True)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)

    form: Mapped["Form"] = relationship("Form", back_populates="questions")
