from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class Bot(Base):
    __tablename__ = "bots"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"))
    name: Mapped[str] = mapped_column(String(100))
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    business_type: Mapped[str | None] = mapped_column(String(100), nullable=True)
    language: Mapped[str] = mapped_column(String(10), default="ru")
    welcome_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    telegram_token_encrypted: Mapped[str | None] = mapped_column(Text, nullable=True)
    telegram_username: Mapped[str | None] = mapped_column(String(100), nullable=True)
    webhook_secret: Mapped[str | None] = mapped_column(String(64), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    owner: Mapped["User"] = relationship("User", back_populates="bots")
    buttons: Mapped[list["BotButton"]] = relationship("BotButton", back_populates="bot", cascade="all, delete-orphan")
    forms: Mapped[list["Form"]] = relationship("Form", back_populates="bot", cascade="all, delete-orphan")
    leads: Mapped[list["Lead"]] = relationship("Lead", back_populates="bot", cascade="all, delete-orphan")
    sessions: Mapped[list["BotSession"]] = relationship("BotSession", back_populates="bot", cascade="all, delete-orphan")
    admins: Mapped[list["BotAdmin"]] = relationship("BotAdmin", back_populates="bot", cascade="all, delete-orphan")
    scenario: Mapped["BotScenario | None"] = relationship("BotScenario", back_populates="bot", cascade="all, delete-orphan")
