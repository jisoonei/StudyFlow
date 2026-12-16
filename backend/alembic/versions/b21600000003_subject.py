"""Optional subject on a task. Do not backfill from titles."""
import sqlalchemy as sa
from alembic import op

revision = "b21600000003"
down_revision = "b21600000002"


def upgrade():
    op.add_column("tasks", sa.Column("subject_id", sa.Integer(), nullable=True))
    op.create_index("ix_tasks_subject_id", "tasks", ["subject_id"])


def downgrade():
    op.drop_index("ix_tasks_subject_id", table_name="tasks")
    op.drop_column("tasks", "subject_id")
