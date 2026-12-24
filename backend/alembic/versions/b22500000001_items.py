"""Archive focus items without detaching their tasks or sessions."""
from alembic import op
import sqlalchemy as sa

revision = "b22500000001"
down_revision = "b22300000001"


def upgrade():
    op.add_column("subjects", sa.Column("archived", sa.Boolean(), nullable=False, server_default=sa.false()))


def downgrade():
    op.drop_column("subjects", "archived")
