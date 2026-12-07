"""reminders / exam_countdowns / summary_preferences

Revision ID: c3d6e9f12a45
Revises: a1c4e7f20b93
Create Date: 2026-12-01 23:55:00.000000
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'c3d6e9f12a45'
down_revision: Union[str, None] = 'a1c4e7f20b93'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'reminders',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('user_id', sa.Integer(), nullable=True),
        sa.Column('title', sa.String(length=255), nullable=False),
        sa.Column('time', sa.String(length=5), nullable=False),
        sa.Column('days', sa.JSON(), nullable=False),
        sa.Column('message', sa.Text(), nullable=True),
        sa.Column('enabled', sa.Boolean(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )
    with op.batch_alter_table('reminders', schema=None) as batch_op:
        batch_op.create_index(batch_op.f('ix_reminders_id'), ['id'], unique=False)
        batch_op.create_index(batch_op.f('ix_reminders_user_id'), ['user_id'], unique=False)

    op.create_table(
        'exam_countdowns',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('user_id', sa.Integer(), nullable=True),
        sa.Column('name', sa.String(length=100), nullable=False),
        sa.Column('date', sa.BigInteger(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )
    with op.batch_alter_table('exam_countdowns', schema=None) as batch_op:
        batch_op.create_index(batch_op.f('ix_exam_countdowns_id'), ['id'], unique=False)
        batch_op.create_index(batch_op.f('ix_exam_countdowns_user_id'), ['user_id'], unique=False)

    op.create_table(
        'summary_preferences',
        sa.Column('user_id', sa.Integer(), nullable=False),
        sa.Column('categories', sa.JSON(), nullable=False),
        sa.PrimaryKeyConstraint('user_id'),
    )


def downgrade() -> None:
    op.drop_table('summary_preferences')

    with op.batch_alter_table('exam_countdowns', schema=None) as batch_op:
        batch_op.drop_index(batch_op.f('ix_exam_countdowns_user_id'))
        batch_op.drop_index(batch_op.f('ix_exam_countdowns_id'))
    op.drop_table('exam_countdowns')

    with op.batch_alter_table('reminders', schema=None) as batch_op:
        batch_op.drop_index(batch_op.f('ix_reminders_user_id'))
        batch_op.drop_index(batch_op.f('ix_reminders_id'))
    op.drop_table('reminders')
