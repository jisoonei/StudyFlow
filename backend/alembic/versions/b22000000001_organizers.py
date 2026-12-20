"""Store linked reminder schedules, countdown dates and focus preferences."""
import sqlalchemy as sa
from alembic import op

revision = "b22000000001"
down_revision = "b21700000001"


def upgrade():
    op.create_table(
        "organizers",
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"),
                  primary_key=True, autoincrement=False),
        sa.Column("revision", sa.Integer(), nullable=False),
        sa.Column("payload", sa.JSON(), nullable=False),
    )


def downgrade():
    op.drop_table("organizers")
