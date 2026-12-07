import os
import sys
from pathlib import Path
import psycopg
import pytest
from fastapi.testclient import TestClient

ROOT_DIR = str(Path(__file__).resolve().parent.parent)
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

db_url = os.getenv("DATABASE_URL", "")
if "taskdb_test" not in db_url:
    raise RuntimeError(
        f"DATABASE_URL must point to taskdb_test before running tests, got: {db_url!r}"
    )

from backend.main import app


@pytest.fixture(autouse=True)
def clean_tasks_table():
    yield
    with psycopg.connect(db_url) as conn:
        with conn.cursor() as cur:
            cur.execute("TRUNCATE TABLE tasks RESTART IDENTITY;")
        conn.commit()


@pytest.fixture
def client():
    with TestClient(app) as c:
        yield c