import os
from collections.abc import Callable, Iterator

import psycopg
import pytest
from fastapi.testclient import TestClient
from psycopg.rows import dict_row

from app.auth import get_current_user_id
from app.db import get_connection
from app.main import app
from app.migrate import migrate_up


@pytest.fixture(scope="session")
def database_url() -> str:
    # A separate database, because the tests empty and rebuild its tables.
    url = os.environ.get("TEST_DATABASE_URL")
    if not url:
        pytest.skip(
            "TEST_DATABASE_URL is not set, so database tests are skipped. "
            "See README.md."
        )
    if url == os.environ.get("DATABASE_URL"):
        pytest.fail("TEST_DATABASE_URL must differ from DATABASE_URL.")
    with psycopg.connect(url) as conn:
        migrate_up(conn)
    return url


@pytest.fixture
def clean_db(database_url: str) -> None:
    with psycopg.connect(database_url) as conn:
        conn.execute("truncate profiles")

    def get_test_connection() -> Iterator[psycopg.Connection]:
        with psycopg.connect(database_url, row_factory=dict_row) as conn:
            yield conn

    app.dependency_overrides[get_connection] = get_test_connection


@pytest.fixture
def client() -> Iterator[TestClient]:
    yield TestClient(app)
    app.dependency_overrides.clear()


@pytest.fixture
def sign_in() -> Callable[[str], None]:
    """Signs in without a token, for tests that aren't about the token check."""

    def sign_in_as(user_id: str) -> None:
        app.dependency_overrides[get_current_user_id] = lambda: user_id

    return sign_in_as
