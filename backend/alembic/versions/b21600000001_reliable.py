"""Version tokens and transaction receipts for regular writes."""
import sqlalchemy as sa
from alembic import op

revision = "b21600000001"
down_revision = "d4b8f1c7a2e9"


def upgrade():
    for name in ("tasks", "reminders"):
        op.add_column(name, sa.Column("version", sa.String(32), nullable=False, server_default="0"))
    op.create_table(
        "write_receipts",
        sa.Column("user_id", sa.Integer, primary_key=True),
        sa.Column("kind", sa.String(16), primary_key=True),
        sa.Column("request_id", sa.String(32), primary_key=True),
        sa.Column("digest", sa.String(64), nullable=False),
        sa.Column("target", sa.Integer),
    )
    op.create_index("ix_receipt_target", "write_receipts", ["user_id", "kind", "target"])


def downgrade():
    op.drop_table("write_receipts")
    for name in ("reminders", "tasks"):
        op.drop_column(name, "version")
