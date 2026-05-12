"""add form question variable keys

Revision ID: b3d7c12f4a10
Revises: 9f4f8e0a2c7d
Create Date: 2026-05-12 12:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "b3d7c12f4a10"
down_revision: Union[str, None] = "9f4f8e0a2c7d"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("form_questions", sa.Column("variable_key", sa.String(length=100), nullable=True))
    op.execute("UPDATE form_questions SET variable_key = 'field_' || id WHERE variable_key IS NULL")
    op.create_index("ix_form_questions_form_variable_key", "form_questions", ["form_id", "variable_key"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_form_questions_form_variable_key", table_name="form_questions")
    op.drop_column("form_questions", "variable_key")
