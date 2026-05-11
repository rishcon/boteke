"""add bot scenarios

Revision ID: 9f4f8e0a2c7d
Revises: 1706141ec566
Create Date: 2026-05-11 17:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "9f4f8e0a2c7d"
down_revision: Union[str, None] = "1706141ec566"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("bot_sessions", sa.Column("current_node_id", sa.String(length=100), nullable=True))
    op.create_table(
        "bot_scenarios",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("bot_id", sa.Integer(), nullable=False),
        sa.Column("draft_nodes_json", sa.JSON(), nullable=False),
        sa.Column("draft_edges_json", sa.JSON(), nullable=False),
        sa.Column("draft_viewport_json", sa.JSON(), nullable=False),
        sa.Column("published_nodes_json", sa.JSON(), nullable=True),
        sa.Column("published_edges_json", sa.JSON(), nullable=True),
        sa.Column("published_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["bot_id"], ["bots.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_bot_scenarios_bot_id"), "bot_scenarios", ["bot_id"], unique=True)


def downgrade() -> None:
    op.drop_index(op.f("ix_bot_scenarios_bot_id"), table_name="bot_scenarios")
    op.drop_table("bot_scenarios")
    op.drop_column("bot_sessions", "current_node_id")
