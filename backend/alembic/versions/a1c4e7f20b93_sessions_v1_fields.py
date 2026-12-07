"""sessions v1 fields: task/title/client_id/deleted_at/updated_at/created_at

Revision ID: a1c4e7f20b93
Revises: e7e77a8d05e2
Create Date: 2026-12-01 23:10:00.000000

B1 第 2-3 项：学习事件字段对齐契约 v1，并加 client_id 幂等唯一约束。
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'a1c4e7f20b93'
down_revision: Union[str, None] = 'e7e77a8d05e2'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table('sessions', schema=None) as batch_op:
        batch_op.add_column(sa.Column('task_id', sa.Integer(), nullable=True))
        batch_op.add_column(sa.Column('title', sa.String(length=255), nullable=True))
        batch_op.add_column(sa.Column('client_id', sa.String(length=64), nullable=True))
        batch_op.add_column(sa.Column('deleted_at', sa.BigInteger(), nullable=True))
        batch_op.add_column(sa.Column('updated_at', sa.BigInteger(), nullable=True))
        batch_op.add_column(sa.Column('created_at', sa.BigInteger(), nullable=True))

    with op.batch_alter_table('sessions', schema=None) as batch_op:
        batch_op.create_index(batch_op.f('ix_sessions_task_id'), ['task_id'], unique=False)
        batch_op.create_index(batch_op.f('ix_sessions_client_id'), ['client_id'], unique=False)
        # NULL 不参与唯一：SQLite/MySQL 均允许多条 client_id 为空的历史记录
        batch_op.create_unique_constraint('uq_sessions_user_client', ['user_id', 'client_id'])

    # 旧数据补入库时间：沿用原 timestamp（不改变历史时间语义）
    op.execute("UPDATE sessions SET created_at = timestamp WHERE created_at IS NULL")


def downgrade() -> None:
    with op.batch_alter_table('sessions', schema=None) as batch_op:
        batch_op.drop_constraint('uq_sessions_user_client', type_='unique')
        batch_op.drop_index(batch_op.f('ix_sessions_client_id'))
        batch_op.drop_index(batch_op.f('ix_sessions_task_id'))

    with op.batch_alter_table('sessions', schema=None) as batch_op:
        batch_op.drop_column('created_at')
        batch_op.drop_column('updated_at')
        batch_op.drop_column('deleted_at')
        batch_op.drop_column('client_id')
        batch_op.drop_column('title')
        batch_op.drop_column('task_id')
