from datetime import datetime, timezone

from sqlalchemy import DateTime, ForeignKey, Integer, JSON
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class BotScenario(Base):
    __tablename__ = "bot_scenarios"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    bot_id: Mapped[int] = mapped_column(Integer, ForeignKey("bots.id", ondelete="CASCADE"), unique=True, index=True)
    draft_nodes_json: Mapped[list] = mapped_column(JSON, default=list)
    draft_edges_json: Mapped[list] = mapped_column(JSON, default=list)
    draft_viewport_json: Mapped[dict] = mapped_column(JSON, default=dict)
    published_nodes_json: Mapped[list | None] = mapped_column(JSON, nullable=True)
    published_edges_json: Mapped[list | None] = mapped_column(JSON, nullable=True)
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    bot: Mapped["Bot"] = relationship("Bot", back_populates="scenario")
