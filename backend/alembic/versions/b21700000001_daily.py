"""Derived Beijing day totals. Quiesce writers during backfill and trigger installation."""
from alembic import op
import sqlalchemy as sa

revision = "b21700000001"
down_revision = "b21600000003"


def day(prefix, mysql):
    stamp = prefix + "timestamp"
    div, mod = ("DIV", "MOD") if mysql else ("/", "%")
    return f"(({stamp} {div} 86400000) + CASE WHEN ({stamp} {mod} 86400000) >= 57600000 THEN 1 ELSE 0 END)"


def valid(prefix):
    return (f"{prefix}user_id IS NOT NULL AND {prefix}timestamp >= 0 "
            f"AND {prefix}duration > 0 AND {prefix}deleted_at IS NULL")


def upgrade():
    mysql = op.get_bind().dialect.name == "mysql"
    op.create_table("study_days",
        sa.Column("user_id", sa.Integer, primary_key=True),
        sa.Column("day_no", sa.BigInteger, primary_key=True),
        sa.Column("minutes", sa.BigInteger, nullable=False))
    op.create_index("ix_sessions_active_time", "sessions", ["user_id", "deleted_at", "timestamp"])
    op.execute(f"""INSERT INTO study_days(user_id, day_no, minutes)
        SELECT user_id, {day('', mysql)}, SUM(duration) FROM sessions
        WHERE {valid('')} GROUP BY user_id, {day('', mysql)}""")
    for _, sql in trigger_statements(mysql):
        op.execute(sql)


def trigger_statements(mysql):
    for action, changes in (("insert", ["NEW"]), ("delete", ["OLD"]), ("update", ["OLD", "NEW"])):
        parts = []
        for row in changes:
            prefix = row + "."
            sign = "-" if row == "OLD" else ""
            parts.append(f"SELECT {prefix}user_id, {day(prefix, mysql)}, {sign}{prefix}duration "
                         f"WHERE {valid(prefix)}")
        body = "INSERT INTO study_days(user_id, day_no, minutes) " + " UNION ALL ".join(parts)
        if mysql:
            # One statement per trigger, including an ownership or day change.
            body += " ON DUPLICATE KEY UPDATE minutes = minutes + VALUES(minutes)"
        else:
            body = "BEGIN " + body + " ON CONFLICT(user_id, day_no) DO UPDATE SET minutes = minutes + excluded.minutes; END"
        yield action, f"CREATE TRIGGER sf_day_{action} AFTER {action} ON sessions FOR EACH ROW {body}"


def downgrade():
    for action in ("insert", "delete", "update"):
        op.execute(f"DROP TRIGGER IF EXISTS sf_day_{action}")
    op.drop_index("ix_sessions_active_time", table_name="sessions")
    op.drop_table("study_days")
