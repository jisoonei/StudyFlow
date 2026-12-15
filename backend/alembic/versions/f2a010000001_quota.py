"""Isolated assistant allowance ledger. No changes to existing balances or users."""
import sqlalchemy as sa
from alembic import op

revision = "f2a010000001"
down_revision = "f1a05b300001"
branch_labels = None
depends_on = None


def upgrade():
    gate = op.create_table(
        "assistant_quota_gate",
        sa.Column("id", sa.Integer, primary_key=True, autoincrement=False),
        sa.Column("last_ms", sa.BigInteger, nullable=False),
    )
    op.bulk_insert(gate, [{"id": 1, "last_ms": 0}])
    op.create_table(
        "assistant_quota_events",
        sa.Column("key_hash", sa.String(64), primary_key=True),
        sa.Column("user_id", sa.Integer, sa.ForeignKey("users.id"), nullable=False),
        sa.Column("bucket", sa.String(12), nullable=False),
        sa.Column("units", sa.Integer, nullable=False),
        sa.Column("at_ms", sa.BigInteger, nullable=False),
        sa.Column("state", sa.String(12), nullable=False),
        sa.Column("binding", sa.String(64), nullable=False),
    )
    op.create_index("ix_quota_owner_at", "assistant_quota_events", ["user_id", "at_ms"])
    op.create_index("ix_quota_at", "assistant_quota_events", ["at_ms"])


def downgrade():
    if op.get_bind().execute(sa.text("SELECT 1 FROM assistant_quota_events LIMIT 1")).first():
        raise RuntimeError("Retain nonempty quota ledger; roll back the application only.")
    op.drop_table("assistant_quota_events")
    op.drop_table("assistant_quota_gate")
