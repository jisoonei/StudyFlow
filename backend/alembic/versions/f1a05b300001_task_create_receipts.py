"""Account-scoped receipts survive task deletion."""

from alembic import op
import sqlalchemy as sa

revision = "f1a05b300001"
down_revision = "d4b8f1c7a2e9"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "task_create_receipts",
        sa.Column("user_id", sa.Integer(), primary_key=True),
        sa.Column("request_id", sa.String(32), primary_key=True),
        sa.Column("digest", sa.String(64), nullable=False),
        sa.Column(
            "task_id", sa.Integer(), sa.ForeignKey("tasks.id", ondelete="SET NULL")
        ),
        sa.Column("created_at", sa.BigInteger(), nullable=False),
    )
    op.create_index(
        "ix_task_create_receipts_task_id", "task_create_receipts", ["task_id"]
    )
    # SQLite connections can disable FK enforcement and reuse deleted rowids.
    if op.get_bind().dialect.name == "sqlite":
        op.execute(
            """CREATE TRIGGER clear_task_receipt AFTER DELETE ON tasks
                      BEGIN UPDATE task_create_receipts SET task_id=NULL WHERE task_id=OLD.id; END"""
        )


def downgrade():
    if op.get_bind().dialect.name == "sqlite":
        op.execute("DROP TRIGGER clear_task_receipt")
    op.drop_table("task_create_receipts")
