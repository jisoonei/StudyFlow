"""AI-02 isolated request ledger and transaction gate."""
import sqlalchemy as sa
from alembic import op

revision = "f8d1ab03e217"
down_revision = "d4b8f1c7a2e9"
branch_labels = depends_on = None


def upgrade():
    gate = op.create_table(
        "assistant_gate",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("revision", sa.BigInteger, nullable=False),
        sa.Column("failures", sa.Integer, nullable=False),
        sa.Column("reopen_at", sa.BigInteger, nullable=False),
    )
    op.bulk_insert(gate, [dict(id=1, revision=0, failures=0, reopen_at=0)])
    op.create_table(
        "assistant_requests",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("user_id", sa.Integer, sa.ForeignKey("users.id"), nullable=False),
        sa.Column("client_id", sa.String(36), nullable=False),
        sa.Column("fingerprint", sa.String(64), nullable=False),
        sa.Column("source", sa.String(64), nullable=False),
        sa.Column("started", sa.BigInteger, nullable=False),
        sa.Column("reserved", sa.Integer, nullable=False),
        sa.Column("state", sa.String(12), nullable=False),
        sa.UniqueConstraint("user_id", "client_id", name="uq_assistant_owner_key"),
    )
    op.create_index("ix_assistant_requests_started", "assistant_requests", ["started"])


def downgrade():
    op.drop_table("assistant_requests")
    op.drop_table("assistant_gate")
