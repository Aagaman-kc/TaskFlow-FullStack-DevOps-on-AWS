
# Task Management API
## Day 1 — Backend Development & Database Integration

> **Project:** Automated Application Deployment with Docker & GitHub Actions  
> **Milestone:** 1 — Build the Application  
> **Date:** December 6, 2026  
> **Status:** Backend CRUD implemented; frontend completion pending.

---

## 1. Project Overview

The goal of this project is to build a simple Task Management application using **FastAPI and PostgreSQL**, then deploy it to AWS EC2 using Docker and automate the deployment process with GitHub Actions.

Today, we established the backend foundation of the application.

### Current Progress

- [x] Created the FastAPI application.
- [x] Connected PostgreSQL using Psycopg 3.
- [x] Implemented automatic database table creation.
- [x] Created CRUD API endpoints.
- [x] Tested API requests locally.
- [ ] Complete the HTML, CSS, and JavaScript frontend.
- [ ] Add automated tests using Pytest.

---

## 2. Technology Stack

| Technology | Purpose |
|---|---|
| Python | Backend programming |
| FastAPI | REST API framework |
| PostgreSQL | Relational database |
| Psycopg 3 | PostgreSQL database driver |
| Pydantic | Request validation |
| Uvicorn | ASGI application server |
| HTML | Frontend structure |
| CSS | Frontend styling |
| JavaScript | Frontend API communication |
| Pytest | Automated testing |
| Docker | Application containerization |
| Docker Compose | Multi-container management |
| GitHub Actions | CI/CD automation |
| Docker Hub | Container image registry |
| AWS EC2 | Cloud deployment |
| Nginx | Reverse proxy |
| Trivy | Container security scanning |

---

## 3. Application Architecture

The application follows a simple three-layer architecture.

```text
                 USER
                   |
                   v
          +------------------+
          |                  |
          |     Browser      |
          |     index.html   |
          |                  |
          +--------+---------+
                   |
                   | HTTP Requests
                   | JavaScript Fetch API
                   |
                   v
          +------------------+
          |                  |
          |     FastAPI      |
          |     Uvicorn      |
          |     Port 8000    |
          |                  |
          +--------+---------+
                   |
                   | Psycopg 3
                   |
                   v
          +------------------+
          |                  |
          |   PostgreSQL     |
          |   Port 5432      |
          |   Database       |
          |   taskdb          |
          |                  |
          +------------------+
```

### Request Flow

1. The user interacts with the frontend.
2. JavaScript sends an HTTP request to FastAPI.
3. FastAPI processes the incoming request.
4. Psycopg communicates with PostgreSQL.
5. PostgreSQL executes the SQL query.
6. FastAPI returns the result as JSON.
7. JavaScript displays the result in the browser.

---

## 4. Project Structure

Current project structure:

```text
task-management-aws/
│
├── backend/
│   ├── __init__.py
│   ├── main.py
│   └── database.py
│
├── tests/
│   └── test_tasks.py
│
├── index.html
├── .env
├── .gitignore
└── myenv/
```

| File | Responsibility |
|---|---|
| `backend/main.py` | FastAPI application and CRUD endpoints |
| `backend/database.py` | PostgreSQL connection and table creation |
| `index.html` | Frontend structure, styling, and JavaScript |
| `tests/test_tasks.py` | Automated API tests (upcoming) |
| `.env` | Environment variables |
| `.gitignore` | Excludes sensitive and unnecessary files |

---

## 5. Database Layer — `backend/database.py`

The database layer is responsible for communicating with PostgreSQL.

We use **Psycopg 3** to execute SQL queries directly instead of introducing an ORM such as SQLAlchemy.

### Current Implementation

```python
import os
import psycopg

DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql://postgres:<YOUR_PASSWORD>@localhost:5432/taskdb"
)


def get_connection():
    return psycopg.connect(DATABASE_URL)


def create_table():
    conn = get_connection()
    cur = conn.cursor()

    cur.execute("""
        CREATE TABLE IF NOT EXISTS tasks(
            id SERIAL PRIMARY KEY,
            title VARCHAR(255) NOT NULL,
            description TEXT,
            completed BOOLEAN DEFAULT FALSE
        );
    """)

    conn.commit()
    cur.close()
    conn.close()
```

### Understanding the Implementation

**1. Importing dependencies**

```python
import os
import psycopg
```

- `os` provides access to environment variables.
- `psycopg` provides PostgreSQL connectivity.

**2. Database connection URL**

```python
DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql://postgres:<YOUR_PASSWORD>@localhost:5432/taskdb"
)
```

`os.getenv()` retrieves the database connection URL from the environment.

This allows us to change database configuration without modifying application code.

**3. Establishing a connection**

```python
def get_connection():
    return psycopg.connect(DATABASE_URL)
```

This function creates a connection to PostgreSQL whenever the application needs database access.

**4. Creating the database table**

```sql
CREATE TABLE IF NOT EXISTS tasks(
    id SERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    completed BOOLEAN DEFAULT FALSE
);
```

The `IF NOT EXISTS` clause prevents an error if the table already exists.

---

## 6. Database Schema

Our application currently uses one PostgreSQL table: `tasks`.

### Table: `tasks`

| Column | Data Type | Constraint | Description |
|---|---|---|---|
| `id` | SERIAL | PRIMARY KEY | Automatically generated task ID |
| `title` | VARCHAR(255) | NOT NULL | Task title |
| `description` | TEXT | Nullable | Optional task description |
| `completed` | BOOLEAN | DEFAULT FALSE | Task completion status |

### Example Records

| id | title | description | completed |
|---:|---|---|---|
| 1 | Learn Docker | Understand containers | FALSE |
| 2 | Build API | Implement FastAPI | TRUE |
| 3 | Learn AWS | Deploy application | FALSE |

### Important Database Concepts

- **SERIAL:** Automatically generates incrementing integer values.
- **PRIMARY KEY:** Uniquely identifies each record.
- **NOT NULL:** Prevents the title from being NULL.
- **TEXT:** Stores variable-length text.
- **BOOLEAN:** Stores TRUE or FALSE.
- **DEFAULT FALSE:** New tasks are incomplete by default.

---

## 7. FastAPI Application — `backend/main.py`

This file contains the main application logic:

- FastAPI initialization.
- Application lifespan management.
- CORS middleware.
- Pydantic request models.
- Health endpoint.
- CRUD endpoints.

### 7.1 Application Initialization

```python
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from fastapi.middleware.cors import CORSMiddleware

from backend.database import get_connection, create_table


@asynccontextmanager
async def startup_logic(app: FastAPI):
    create_table()
    yield
    print("Shutting down!")


app = FastAPI(
    title="Task Management API",
    lifespan=startup_logic
)
```

#### Understanding Lifespan

FastAPI lifespan manages application startup and shutdown.

- Code before `yield` runs during startup.
- Code after `yield` runs during shutdown.

In our application, `create_table()` runs when FastAPI starts.

This ensures the database table exists before the application begins accepting requests.

### 7.2 CORS Middleware

```python
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)
```

CORS stands for **Cross-Origin Resource Sharing**.

Browsers restrict JavaScript requests between different origins.

For example:

```text
Frontend: http://localhost:5500
Backend:  http://127.0.0.1:8000
```

CORS middleware allows the browser to communicate with the backend.

| Configuration | Purpose |
|---|---|
| `allow_origins` | Specifies permitted origins |
| `allow_methods` | Specifies permitted HTTP methods |
| `allow_headers` | Specifies permitted request headers |

The wildcard configuration is currently intended for local development. We will restrict it before production deployment.

### 7.3 Pydantic Request Models

```python
class TaskCreate(BaseModel):
    title: str
    description: str | None = None


class TaskUpdate(BaseModel):
    title: str | None = None
    description: str | None = None
    completed: bool | None = None
```

Pydantic validates incoming request data.

**TaskCreate**

Used when creating a new task.

- `title`: Required string.
- `description`: Optional string.

**TaskUpdate**

Used when updating an existing task.

All fields are optional, allowing the frontend to send only the values that need changing.

Example:

```json
{
    "completed": true
}
```

This updates the completion status without requiring the title and description again.

---

## 8. CRUD API Endpoints

CRUD stands for:

| Operation | Meaning |
|---|---|
| C | Create |
| R | Read |
| U | Update |
| D | Delete |

Our API currently implements the following endpoints:

| HTTP Method | Endpoint | Description |
|---|---|---|
| GET | `/health` | Check API availability |
| POST | `/tasks` | Create a task |
| GET | `/tasks` | Retrieve all tasks |
| GET | `/tasks/{task_id}` | Retrieve one task |
| PUT | `/tasks/{task_id}` | Update a task |
| DELETE | `/tasks/{task_id}` | Delete a task |

### 8.1 Create a Task

**Endpoint**

```http
POST /tasks
```

**Request Body**

```json
{
    "title": "Learn Docker",
    "description": "Understand Docker containers"
}
```

**SQL Query**

```sql
INSERT INTO tasks (title, description)
VALUES (%s, %s)
RETURNING id, title, description, completed;
```

Important concepts:

- `INSERT` adds a new database record.
- `%s` represents a parameterized SQL placeholder.
- `RETURNING` retrieves the newly inserted record.
- `commit()` saves the database changes.

### 8.2 Retrieve All Tasks

**Endpoint**

```http
GET /tasks
```

**SQL Query**

```sql
SELECT id, title, description, completed
FROM tasks
ORDER BY id;
```

The `fetchall()` method retrieves all returned records.

The endpoint converts database rows into a list of dictionaries that FastAPI can return as JSON.

### 8.3 Retrieve One Task

**Endpoint**

```http
GET /tasks/1
```

**SQL Query**

```sql
SELECT id, title, description, completed
FROM tasks
WHERE id = %s;
```

The `fetchone()` method retrieves one matching record.

If the requested task does not exist, FastAPI raises:

```python
HTTPException(
    status_code=404,
    detail="Task not found"
)
```

### 8.4 Update a Task

**Endpoint**

```http
PUT /tasks/1
```

**Request Body**

```json
{
    "completed": true
}
```

**SQL Query**

```sql
UPDATE tasks
SET title = %s,
    description = %s,
    completed = %s
WHERE id = %s
RETURNING id, title, description, completed;
```

Our current implementation follows this process:

1. Retrieve the existing task.
2. Check whether the task exists.
3. Preserve existing values for omitted fields.
4. Replace the fields supplied by the request.
5. Execute the UPDATE query.
6. Return the updated task.

**Current limitation:** Explicitly setting `description` to `null` is not yet distinguished from omitting that field.

### 8.5 Delete a Task

**Endpoint**

```http
DELETE /tasks/1
```

**SQL Query**

```sql
DELETE FROM tasks
WHERE id = %s
RETURNING id;
```

`RETURNING` confirms which record was deleted.

Successful response:

```json
{
    "message": "Task deleted successfully"
}
```

If the task does not exist, the API returns HTTP 404.

---

## 9. Important Backend Concepts Learned

| Concept | Application |
|---|---|
| FastAPI | `FastAPI()` |
| Lifespan | `asynccontextmanager` |
| Middleware | `add_middleware()` |
| CORS | `CORSMiddleware` |
| Pydantic | Request validation |
| Database connection | `psycopg.connect()` |
| Database cursor | `conn.cursor()` |
| SQL execution | `cur.execute()` |
| Parameterized SQL | `%s` placeholders |
| SQL injection prevention | Parameterized queries |
| Retrieve one row | `fetchone()` |
| Retrieve multiple rows | `fetchall()` |
| Save changes | `commit()` |
| HTTP error handling | `HTTPException` |
| Environment variables | `os.getenv()` |

---

## 10. Security and Code Quality Improvements

The current implementation works locally, but several improvements should be completed before deployment.

### 10.1 Environment Variables

Database credentials should not be hardcoded in application code.

Create a `.env` file:

```env
DATABASE_URL=postgresql://postgres:<YOUR_PASSWORD>@localhost:5432/taskdb
```

Read the variable using:

```python
import os

DATABASE_URL = os.getenv("DATABASE_URL")
```

The `.env` file must not be committed to Git.

If the database password previously shared was real, rotate it.

### 10.2 Git Ignore

Create a `.gitignore` file:

```gitignore
myenv/
.venv/
.env
__pycache__/
*.pyc
.pytest_cache/
```

This prevents sensitive credentials and unnecessary files from entering the repository.

### 10.3 Database Connection Cleanup

The current implementation manually closes connections and cursors.

A potential problem is that if a query raises an exception, cleanup statements may not execute.

Psycopg 3 supports context managers:

```python
with psycopg.connect(DATABASE_URL) as conn:
    with conn.cursor() as cur:
        cur.execute("SELECT * FROM tasks;")
```

The context managers handle transaction completion and resource cleanup.

We should apply this pattern consistently in a later cleanup pass.

### 10.4 Input Validation

We should add explicit validation for task titles.

Example:

```python
from pydantic import BaseModel, Field


class TaskCreate(BaseModel):
    title: str = Field(min_length=1, max_length=255)
    description: str | None = None
```

This prevents empty titles and titles exceeding the database column's length.

### 10.5 CORS Configuration

The current wildcard configuration is convenient for development.

Before deployment, we should restrict allowed origins to the actual frontend origin or serve frontend and backend through the same Nginx origin.

### 10.6 Frontend API URL

The current frontend uses a local API address:

```javascript
const BASE_URL = "http://127.0.0.1:8000";
```

This will need to change during deployment.

Our planned approach is to serve the frontend through Nginx and use same-origin API requests.

---

## 11. Local Testing Results

The FastAPI application was started using Uvicorn.

**Command**

```bash
uvicorn backend.main:app --reload
```

Observed server logs included:

```text
GET     /tasks       200 OK
OPTIONS /tasks       200 OK
POST    /tasks       200 OK
GET     /tasks       200 OK
DELETE  /tasks/1     200 OK
GET     /tasks       200 OK
```

### Understanding the Results

| Status / Method | Meaning |
|---|---|
| `200 OK` | Request processed successfully |
| `GET` | Retrieve data |
| `POST` | Create data |
| `DELETE` | Delete data |
| `OPTIONS` | Browser preflight request, commonly associated with CORS |

The application also restarted successfully after Uvicorn detected code changes.

---

## 12. Frontend — `index.html`

The frontend will provide a dashboard for interacting with the Task Management API.

### Planned Features

- API status indicator.
- Total task counter.
- Pending task counter.
- Completed task counter.
- Create task form.
- All, Pending, and Completed filters.
- Search functionality.
- Task cards.
- Completion checkbox.
- Edit task modal.
- Delete task button.
- Toast notifications.

### Frontend Technologies

| Technology | Responsibility |
|---|---|
| HTML | Dashboard structure |
| CSS | Layout and styling |
| JavaScript | Application logic |
| Fetch API | HTTP communication |

Example JavaScript request:

```javascript
fetch("http://127.0.0.1:8000/tasks", {
    method: "POST",
    headers: {
        "Content-Type": "application/json"
    },
    body: JSON.stringify({
        title: "Learn Docker",
        description: "Understand containers"
    })
});
```

**Current status:** The frontend is partially implemented. We still need to finish the HTML, CSS, and JavaScript integration and test all operations through the browser.

---

## 13. Known Issues and Action Items

| Priority | Task |
|---|---|
| Critical | Move database credentials into `.env` |
| Critical | Verify `.gitignore` |
| Critical | Rotate the previously exposed password if genuine |
| High | Improve database connection cleanup |
| High | Add title validation |
| High | Complete frontend integration |
| High | Add automated Pytest tests |
| High | Restrict CORS before deployment |
| Medium | Improve API error handling |
| Medium | Add timestamps to tasks |
| Low | Improve nullable update handling |

---

## 14. Day 2 — Next Steps

We will continue from the current implementation rather than rebuilding the application.

### Step 1 — Complete the Frontend

- Finish the HTML structure.
- Complete CSS styling.
- Finish JavaScript functions.
- Connect frontend actions to FastAPI.
- Test creating and retrieving tasks.
- Test editing and completing tasks.
- Test deleting tasks.

### Step 2 — Improve the Backend

- Move credentials into `.env`.
- Verify `.gitignore`.
- Improve database connection cleanup.
- Add title validation.
- Improve error handling.
- Review CORS configuration.

### Step 3 — Add Pytest Tests

Create:

```text
tests/
└── test_tasks.py
```

Planned test cases:

- Health endpoint.
- Create task.
- List all tasks.
- Retrieve one task.
- Retrieve nonexistent task.
- Update task.
- Update nonexistent task.
- Delete task.
- Delete nonexistent task.
- Invalid request validation.

Tests should use a separate test database to avoid accidentally modifying development data.

### Step 4 — Complete Milestone 1

Verify that:

- FastAPI starts successfully.
- PostgreSQL connectivity works.
- Automatic table creation works.
- All CRUD operations work.
- Frontend communicates with the API.
- Automated tests pass.
- Database records persist.

### Step 5 — Begin Dockerization

Once Milestone 1 is complete, start Milestone 2.

---

## 15. Overall Project Roadmap

### Milestone 1 — Build the Application

```text
FastAPI
   |
PostgreSQL
   |
CRUD API
   |
Frontend
   |
Pytest
```

**Status:** In progress.

### Milestone 2 — Dockerization

```text
FastAPI
   |
Dockerfile
   |
Docker Compose
   |
PostgreSQL Container
   |
Persistent Volume
```

**Status:** Upcoming.

### Milestone 3 — AWS Deployment

```text
AWS Account
   |
Ubuntu EC2
   |
Docker Installation
   |
Application Deployment
   |
Nginx Reverse Proxy
```

**Status:** Upcoming.

### Milestone 4 — CI/CD Automation

```text
Developer
   |
GitHub
   |
GitHub Actions
   |
Pytest
   |
Docker Build
   |
Trivy Security Scan
   |
Docker Hub
   |
SSH Deployment
   |
AWS EC2
```

**Status:** Upcoming.

### Milestone 5 — Final Verification

- Application testing.
- Deployment verification.
- Documentation.
- Security review.
- AWS cost review and cleanup.

**Status:** Upcoming.

---

## 16. Local Development Commands

### Activate Virtual Environment

**Windows PowerShell**

```powershell
.\myenv\Scripts\Activate.ps1
```

**Linux / macOS**

```bash
source myenv/bin/activate
```

### Start FastAPI

```bash
uvicorn backend.main:app --reload
```

### Open API Documentation

Swagger UI:

```text
http://127.0.0.1:8000/docs
```

ReDoc:

```text
http://127.0.0.1:8000/redoc
```

Health endpoint:

```text
http://127.0.0.1:8000/health
```

### Run Tests

After creating the test suite:

```bash
pytest -v
```

---

## 17. Important Project Decisions

| Decision | Reason |
|---|---|
| FastAPI | Lightweight Python REST API framework |
| PostgreSQL | Reliable relational database |
| Psycopg 3 | Direct SQL without ORM complexity |
| Docker Compose | Manage application and database containers |
| AWS EC2 | Host the deployed application |
| Docker Hub | Store container images |
| GitHub Actions | Automate CI/CD |
| Nginx | Reverse proxy and frontend serving |
| Trivy | Container vulnerability scanning |

### Scope Control

To keep this project focused and achievable, we are not introducing:

- Kubernetes.
- Terraform.
- Microservices.
- AWS RDS.
- SQLAlchemy ORM.
- Alembic migrations.

The goal is to demonstrate practical DevOps skills without unnecessary application complexity.

---

## 18. Day 1 Completion Summary

### Completed

- [x] Python development environment prepared.
- [x] FastAPI application created.
- [x] PostgreSQL database connected.
- [x] Automatic table creation implemented.
- [x] Database schema designed.
- [x] Pydantic request models created.
- [x] Health endpoint implemented.
- [x] Create task endpoint implemented.
- [x] Get all tasks endpoint implemented.
- [x] Get one task endpoint implemented.
- [x] Update task endpoint implemented.
- [x] Delete task endpoint implemented.
- [x] Local API requests tested.
- [x] Uvicorn server running successfully.

### Remaining

- [ ] Complete HTML frontend.
- [ ] Finish CSS styling.
- [ ] Complete JavaScript API integration.
- [ ] Test CRUD operations through the browser.
- [ ] Improve database connection cleanup.
- [ ] Configure `.env` and `.gitignore`.
- [ ] Add Pytest tests.
- [ ] Complete Milestone 1.

---

## 19. Learning Methodology

We will follow the same learning process throughout the project:

```text
       UNDERSTAND
            |
            v
        IMPLEMENT
            |
            v
          TEST
            |
            v
      TROUBLESHOOT
            |
            v
      MOVE FORWARD
```

The objective is not simply to make the application work.

We want to understand how each component works, why it is needed, how it interacts with the other components, and how to troubleshoot it when something fails.

**Day 1 established the backend foundation. Day 2 will complete the frontend and move us closer to a fully tested application.**

---

*End of Day 1 Documentation*
