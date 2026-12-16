"""Join independent receipt migrations without rewriting either revision."""
revision = "b21600000002"
down_revision = ("f1a05b300001", "b21600000001")


def upgrade():
    pass


def downgrade():
    pass
