import psycopg

from app.db import MIGRATIONS_DIR
from app.migrate import migrate_down, migrate_up

VERSIONS = sorted(
    p.name.removesuffix(".up.sql") for p in MIGRATIONS_DIR.glob("*.up.sql")
)


def test_every_migration_rolls_back_and_reapplies(database_url):
    with psycopg.connect(database_url) as conn:
        assert migrate_up(conn) == []

        for version in reversed(VERSIONS):
            assert migrate_down(conn) == version
        assert migrate_down(conn) is None

        assert migrate_up(conn) == VERSIONS


def test_profiles_table_has_row_level_security(database_url):
    with psycopg.connect(database_url) as conn:
        enabled = conn.execute(
            "select relrowsecurity from pg_class where relname = 'profiles'"
        ).fetchone()[0]
    assert enabled
