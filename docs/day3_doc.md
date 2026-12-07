# TaskFlow — Milestone 1: Automated Tests and Backend Hardening

**Project:** Automated Application Deployment with Docker & GitHub Actions  
**Milestone:** 1 — Automated Testing and Backend Hardening  
**Status:** ✅ D1 complete — 12/12 tests pass, development database untouched, isolation proven  
**Date:** Day 3 of the project

---

# 1. Milestone Overview

## What did we accomplish?

Today, we made three related improvements to the backend:

1. Added a 12-case automated test suite covering every endpoint and important failure path.
2. Fixed two issues discovered while writing the tests:
   - `pytest` was missing from the application image.
   - Tests were silently connecting to the wrong database.
3. Hardened the backend with Pydantic field validation and safe database connection handling.

The application still works the same in the browser. The important difference is that we can now change the application and know within seconds whether a change broke something.

---

# 2. Why Tests Matter in DevOps

Tests are essential because they provide a **repeatable definition of working software**.

## 2.1 Without tests, CI/CD is not safe

The deployment pipeline that we will build on D5–D6 will follow this flow:

```text
push → GitHub Actions → build image → scan → push to ECR → deploy to EKS
```

If no test step exists, this entire chain becomes a machine that ships bugs into production faster.

Automation amplifies whatever it automates. Automating an unverified deployment is more dangerous than deploying manually, because a human reviewer may at least notice that the application is broken before submitting it.

> Tests act as the gate. Everything downstream — Trivy, ECR, Kubernetes rollout — assumes that the code has already passed verification.

## 2.2 What tests provide

| Without tests | With tests |
|---|---|
| “It worked on my machine” | “It passes the same checks in CI” |
| Manual click-through before every push | Automated 12-case regression suite |
| Bugs found in production | Bugs found in a pull request before review |
| Fear of refactoring | Confidence to refactor |
| “Should I deploy?” | “The pipeline is green, so deployment is verified” |

## 2.3 The three main protections

### Silent regressions

If someone changes the SQL query in `get_task` and accidentally removes the `WHERE id = %s` clause, `test_get_existing_task` will catch it because the returned row will have the wrong ID.

### Schema drift

If the Pydantic model is changed to allow empty titles, `test_create_empty_title_returns_422` will fail before an invalid task reaches the database.

### Broken deployments

Without automated tests, a typo in `main.py` can be built into an image, pushed to ECR, deployed to EKS, and discovered only after deployment.

With tests, the pipeline turns red before anything downstream runs.

---

# 3. Changes We Made

## 3.1 `backend/requirements.txt` — test dependencies

### Before

The file contained only runtime dependencies:

- `fastapi`
- `uvicorn`
- `psycopg[binary]`

### After

We added:

- `pytest`
- `httpx`

### Why it was necessary

The Docker image is built from `backend/requirements.txt`.

Without `pytest`, this command fails:

```bash
docker compose run app pytest
```

The application image cannot find the `pytest` executable.

At this stage, runtime and test dependencies use the same requirements file. We will split them into a separate development requirements file on D5 when CI needs to install test dependencies independently.

---

## 3.2 `backend/main.py` — Pydantic field validation

### Before

```python
class TaskCreate(BaseModel):
    title: str
    description: str | None = None
```

### After

```python
class TaskCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    description: str | None = Field(default=None, max_length=2000)
```

### Validation rules

| Rule | Purpose |
|---|---|
| `min_length=1` | Rejects empty titles with a `422` response instead of sending invalid data to PostgreSQL |
| `max_length=255` | Matches the database `VARCHAR(255)` column |
| `max_length=2000` | Prevents descriptions from exceeding the supported database size |
| `Field(...)` | Marks `title` as required |

The `...` value means that the field is required. Without it, Pydantic may treat the field as optional and could silently accept a missing title.

### Why this is important

An overlong title previously reached PostgreSQL, caused `StringDataRightTruncation`, and returned a `500 Internal Server Error`.

The new behavior returns `422 Unprocessable Entity` instead:

| Status | Meaning |
|---|---|
| `422` | The client sent invalid data |
| `500` | The server encountered an internal application or database error |

Input validation at the API boundary is a security and reliability control. SQL, business logic, and database operations should receive only valid input.

---

## 3.3 `tests/conftest.py` — database isolation

```python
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
```

## Line-by-line explanation

| Line or construct | What it does | Why it exists |
|---|---|---|
| `sys.path.insert(0, ROOT_DIR)` | Adds the repository root to Python's import path | Makes `backend.main` imports reliable inside and outside Docker |
| `db_url = os.getenv("DATABASE_URL", "")` | Reads the database URL from the environment | Both the app and test suite use the same database source |
| `if "taskdb_test" not in db_url: raise` | Stops the suite if the test database is not selected | Prevents tests from modifying the development database |
| `from backend.main import app` | Imports the application after the safety check | The app reads `DATABASE_URL` at import time |
| `@pytest.fixture(autouse=True)` | Applies the fixture to every test automatically | Guarantees cleanup after each test |
| `yield` | Runs cleanup after the test function returns | Cleanup still occurs when a test fails |
| `TRUNCATE TABLE` | Removes all task rows | Prevents previous tests from affecting later tests |
| `RESTART IDENTITY` | Resets the PostgreSQL ID sequence | Ensures IDs start consistently for every test |
| `TestClient(app)` | Runs FastAPI without real HTTP or `uvicorn` | Tests execute in-process and run significantly faster |

## The bug this fixes

The original test setup read `TEST_DATABASE_URL`, while the application read `DATABASE_URL`.

As a result:

- The test setup thought it was targeting `taskdb_test`.
- The application was actually targeting `taskdb`.
- The cleanup fixture could erase real development tasks.

Now, `DATABASE_URL` is the single source of truth. If it does not point to `taskdb_test`, the test suite refuses to run.

---

## 3.4 `tests/test_tasks.py` — 12 test cases

## Coverage map

| Endpoint | Success case | Failure case |
|---|---|---|
| `GET /health` | ✅ Response body checked | — |
| `POST /tasks` | ✅ Full body with `completed: false` | ✅ Missing title → `422` |
| `POST /tasks` | — | ✅ Empty title → `422` |
| `GET /tasks` | ✅ Empty list | — |
| `GET /tasks` | ✅ Populated list with two tasks | — |
| `GET /tasks/{id}` | ✅ Returns the correct task ID | ✅ Missing ID → `404` |
| `PUT /tasks/{id}` | ✅ Partial update | ✅ Missing ID → `404` |
| `DELETE /tasks/{id}` | ✅ Row removed and follow-up GET returns `404` | ✅ Missing ID → `404` |

## Design choices

### Explicit status codes

Tests use exact comparisons such as:

```python
assert response.status_code == 200
assert response.status_code == 404
assert response.status_code == 422
```

They do not accept a broad range of successful status codes. A test that accepts either `200` or `201` could hide an unintended API change.

### Response body assertions

The health test verifies the complete response:

```python
assert response.json() == {"status": "healthy"}
```

A status-only assertion would pass even if the response body were broken.

### Database default verification

`test_create_valid_task` verifies that `completed` is `False`.

This confirms that PostgreSQL's `BOOLEAN DEFAULT FALSE` is applied and returned correctly.

### Partial update verification

`test_update_existing_task` sends only the title and `completed` fields.

The test verifies that omitted fields, such as `description`, remain preserved.

### Delete verification

`test_delete_existing_task` performs a follow-up `GET` request.

This proves that the task row was actually deleted, not merely that the delete endpoint returned a success status.

---

# 4. Verification Evidence

## 4.1 Test run

```text
collected 12 items

tests/test_tasks.py::test_health PASSED                                  [  8%]
tests/test_tasks.py::test_create_valid_task PASSED                       [ 16%]
tests/test_tasks.py::test_create_missing_title_returns_422 PASSED        [ 25%]
tests/test_tasks.py::test_create_empty_title_returns_422 PASSED          [ 33%]
tests/test_tasks.py::test_list_tasks_empty PASSED                        [ 41%]
tests/test_tasks.py::test_list_tasks_populated PASSED                    [ 50%]
tests/test_tasks.py::test_get_existing_task PASSED                       [ 58%]
tests/test_tasks.py::test_get_missing_task_returns_404 PASSED            [ 66%]
tests/test_tasks.py::test_update_existing_task PASSED                    [ 75%]
tests/test_tasks.py::test_update_missing_task_returns_404 PASSED         [ 83%]
tests/test_tasks.py::test_delete_existing_task PASSED                    [ 91%]
tests/test_tasks.py::test_delete_missing_task_returns_404 PASSED         [100%]

12 passed, 1 warning in 0.55s
```

## 4.2 Database isolation proof

The development database task count was checked before and after running the test suite:

```bash
docker exec ... psql -U postgres -d taskdb -c "SELECT COUNT(*) FROM tasks;"
```

```text
 count
-------
     2
```

The count remained at exactly `2` before and after testing.

This proves:

- Tests ran against `taskdb_test`.
- Cleanup ran correctly.
- Development task data was never touched.

If the tests had used `taskdb`, the count would have changed because tests insert and delete many rows.

> This is the most important verification in the milestone. A test suite that corrupts the development database is worse than having no test suite.

## 4.3 Warning

```text
StarletteDeprecationWarning: Using httpx with starlette.testclient is deprecated;
install httpx2 instead.
```

This warning is non-blocking.

It originates from the FastAPI and Starlette dependency stack:

- Starlette is migrating toward `httpx2`.
- The installed versions are pinned by the currently resolved dependencies.
- It should be resolved by a future FastAPI or Starlette release.

We will not chase this warning until the dependency upgrade provides a compatible fix.

---

# 5. What We Learned

| Concept | Why it matters later |
|---|---|
| Environment-variable injection | CI uses the same pattern by passing `DATABASE_URL` to pytest through a Postgres service container |
| `autouse` fixtures | Reusable setup and teardown is useful for databases, files, Terraform state, and external services |
| Assert behavior, not only status | Validates that responses and database changes are actually correct |
| Guard destructive tests | A test suite must prove that it cannot damage real development or production data |
| App import ordering | Applications that read environment variables at import time require careful initialization order |

---

# 6. Next Milestone

## Objective: AWS foundation

The next milestone includes:

- Creating a budget alarm at $20.
- Confirming that the budget alarm email arrives.
- Applying Terraform to create:
  - ECR repositories.
  - A GitHub OIDC provider.
  - A deployer IAM role.
- Recording four Terraform outputs:
  - ECR URLs.
  - Deployer IAM role ARN.
  - OIDC provider ARN.
- Adding the required GitHub repository secrets.

## Check before starting D2

```bash
cd infra/terraform 2>&1 || echo "not created yet"
```

If `infra/terraform/` does not exist:

1. Create the Terraform files from scratch.
2. Review `main.tf` and `variables.tf`.
3. Run `terraform apply`.

Send `main.tf` and `variables.tf` for review before applying Terraform. The GitHub OIDC subject claim must be exact; an incorrect claim causes silent authentication failures later.
