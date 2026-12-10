"""user_identities（微信/密码身份绑定）

Revision ID: d4b8f1c7a2e9
Revises: c3d6e9f12a45
Create Date: 2026-12-10 21:00:00.000000
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'd4b8f1c7a2e9'
down_revision: Union[str, None] = 'c3d6e9f12a45'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # openid 大小写敏感：MySQL 默认排序规则不区分大小写，必须用二进制比较
    external_id_type = sa.String(length=64).with_variant(
        sa.String(length=64, collation='utf8mb4_bin'), 'mysql'
    )
    op.create_table(
        'user_identities',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('user_id', sa.Integer(), nullable=False),
        sa.Column('provider', sa.String(length=20), nullable=False),
        sa.Column('external_id', external_id_type, nullable=False),
        sa.Column('created_at', sa.BigInteger(), nullable=False),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], name='fk_user_identities_user'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('provider', 'external_id', name='uq_user_identities_provider_external'),
        sa.UniqueConstraint('user_id', 'provider', name='uq_user_identities_user_provider'),
    )
    with op.batch_alter_table('user_identities', schema=None) as batch_op:
        batch_op.create_index(batch_op.f('ix_user_identities_id'), ['id'], unique=False)
        batch_op.create_index(batch_op.f('ix_user_identities_user_id'), ['user_id'], unique=False)


def downgrade() -> None:
    with op.batch_alter_table('user_identities', schema=None) as batch_op:
        batch_op.drop_index(batch_op.f('ix_user_identities_user_id'))
        batch_op.drop_index(batch_op.f('ix_user_identities_id'))
    op.drop_table('user_identities')
