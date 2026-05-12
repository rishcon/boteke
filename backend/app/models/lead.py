from datetime import datetime, timezone

from sqlalchemy import BigInteger, DateTime, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class Lead(Base):
    __tablename__ = "leads"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    bot_id: Mapped[int] = mapped_column(Integer, ForeignKey("bots.id", ondelete="CASCADE"))
    form_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("forms.id", ondelete="SET NULL"), nullable=True)
    telegram_user_id: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    telegram_username: Mapped[str | None] = mapped_column(String(100), nullable=True)
    telegram_first_name: Mapped[str | None] = mapped_column(String(100), nullable=True)
    answers_json: Mapped[dict] = mapped_column(JSON, default=dict)
    # status: new | in_progress | completed | cancelled
    status: Mapped[str] = mapped_column(String(50), default="new")
    comment: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    bot: Mapped["Bot"] = relationship("Bot", back_populates="leads")
    form: Mapped["Form | None"] = relationship("Form")

    @property
    def answers(self) -> list[dict]:
        source = self.answers_json or {}
        answers = source.get("answers") if isinstance(source, dict) and isinstance(source.get("answers"), dict) else source
        return [{"question": question, "answer": answer} for question, answer in dict(answers or {}).items()]
