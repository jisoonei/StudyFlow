"""Keep original subjects and freeze collection attribution for past sessions."""
from alembic import op
import sqlalchemy as sa

revision = "b22300000001"
down_revision = "b22000000001"


def upgrade():
    op.add_column("tasks", sa.Column("timer_mode", sa.String(8), nullable=False, server_default="down"))
    op.add_column("sessions", sa.Column("collection_id", sa.Integer))
    op.add_column("sessions", sa.Column("collection_name_snapshot", sa.String(100)))
    op.create_index("ix_sessions_collection_time", "sessions", ["user_id", "collection_id", "timestamp"])
    op.execute("UPDATE tasks SET timer_mode='up' WHERE planned_minutes <= 0")
    op.execute("""
        INSERT INTO collections(user_id,name,created_at)
        SELECT DISTINCT s.user_id,s.name,0 FROM subjects s
        WHERE s.user_id IS NOT NULL AND NOT EXISTS (
            SELECT 1 FROM collections c WHERE c.user_id=s.user_id AND c.name=s.name)
    """)
    op.execute("""
        UPDATE tasks SET collection_id=(
            SELECT MIN(c.id) FROM subjects s JOIN collections c
              ON c.user_id=s.user_id AND c.name=s.name
            WHERE s.user_id=tasks.user_id AND s.id=tasks.subject_id)
        WHERE collection_id IS NULL AND subject_id IS NOT NULL
    """)
    op.execute("""
        UPDATE sessions SET collection_id=COALESCE(
            (SELECT c.id FROM tasks t JOIN collections c
              ON c.id=t.collection_id AND c.user_id=t.user_id
              WHERE t.user_id=sessions.user_id AND t.id=sessions.task_id),
            (SELECT MIN(c.id) FROM subjects s JOIN collections c
              ON c.user_id=s.user_id AND c.name=s.name
              WHERE s.user_id=sessions.user_id AND s.id=sessions.subject_id))
        WHERE task_id IS NOT NULL OR subject_id IS NOT NULL
    """)
    op.execute("""
        UPDATE sessions SET collection_name_snapshot=(
          SELECT c.name FROM collections c WHERE c.user_id=sessions.user_id AND c.id=sessions.collection_id)
        WHERE collection_id IS NOT NULL
    """)


def downgrade():
    op.drop_index("ix_sessions_collection_time",table_name="sessions")
    op.drop_column("sessions","collection_name_snapshot")
    op.drop_column("sessions","collection_id")
    op.drop_column("tasks","timer_mode")
