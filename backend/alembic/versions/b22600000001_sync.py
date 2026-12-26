"""Account-scoped dialogue history and opt-in push subscriptions."""
from alembic import op
import sqlalchemy as sa

revision = "b22600000001"
down_revision = "b22500000001"


def owner():
    return sa.ForeignKey("users.id", ondelete="CASCADE")


def upgrade():
    op.create_table("chat_archives",
        sa.Column("user_id", sa.Integer, owner(), primary_key=True),
        sa.Column("revision", sa.Integer, nullable=False),
        sa.Column("epoch", sa.Integer, nullable=False),
        sa.Column("threads", sa.JSON, nullable=False))
    op.create_table("push_targets",
        sa.Column("key", sa.String(64), primary_key=True),
        sa.Column("user_id", sa.Integer, owner(), nullable=False),
        sa.Column("channel", sa.String(12), nullable=False),
        sa.Column("zone", sa.String(64), nullable=False),
        sa.Column("data", sa.JSON, nullable=False),
        sa.Column("created", sa.BigInteger, nullable=False))
    op.create_index("ix_push_targets_user_id","push_targets",["user_id"])
    op.create_table("push_receipts",
        sa.Column("key", sa.String(64), primary_key=True),
        sa.Column("created", sa.BigInteger, nullable=False))
    op.create_index("ix_push_receipts_created","push_receipts",["created"])


def downgrade():
    for name in ("push_receipts","push_targets","chat_archives"):
        op.drop_table(name)
