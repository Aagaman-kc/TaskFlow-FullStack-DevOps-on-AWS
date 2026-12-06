# ============================================================
# DAY 1 DOCUMENTATION — TASK MANAGEMENT API
# ============================================================

# Project: Automated Application Deployment with Docker & GitHub Actions
# Milestone: 1 — Build the FastAPI Application
# Date: December 6, 2026
# Status: Backend CRUD implemented and tested locally.
#         Frontend implementation pending completion.


# ============================================================
# 1. PROJECT OVERVIEW
# ============================================================

Today we built the backend foundation of our Task Management
application using FastAPI and PostgreSQL.

The objective is to develop a simple application that we will
later containerize, deploy to AWS EC2, and automate using
GitHub Actions.

Current progress:

- FastAPI application created.
- PostgreSQL database connection established.
- Automatic table creation implemented.
- CRUD endpoints implemented.
- API tested locally.
- HTML/CSS/JavaScript frontend partially completed.
- Frontend integration and testing remain.

Our focus is to build a functional application before introducing
Docker, AWS, Nginx, and CI/CD.


# ============================================================
# 2. TECHNOLOGY STACK
# ============================================================

| Technology       | Purpose                              |
|------------------|--------------------------------------|
| Python           | Backend programming language         |
| FastAPI          | REST API framework                   |
| PostgreSQL       | Relational database                  |
| Psycopg 3        | PostgreSQL database driver           |
| Pydantic         | Request validation                   |
| Uvicorn          | ASGI application server              |
| HTML             | Frontend structure                   |
| CSS              | Frontend styling                     |
| JavaScript       | Frontend API communication           |
| Pytest           | Automated testing (upcoming)         |
| Docker           | Application containerization         |
| Docker Compose   | Multi-container management           |
| GitHub Actions   | CI/CD automation                     |
| Docker Hub       | Container image registry             |
| AWS EC2          | Cloud deployment                     |
| Nginx            | Reverse proxy                        |
| Trivy            | Container security scanning          |


# ============================================================
# 3. CURRENT LOCAL ARCHITECTURE
# ============================================================

                    USER
                      |
                      v
              +---------------+
              |               |
              |   Browser     |
              |   index.html  |
              |               |
              +-------+-------+
                      |
                      | HTTP Requests (JavaScript fetch)
                      |
                      v
              +---------------+
              |               |
              |   FastAPI     |
              |   Uvicorn     |
              |   Port 8000   |
              |               |
              +-------+-------+
                      |
                      | Psycopg 3
                      |
                      v
              +---------------+
              |               |
              |  PostgreSQL   |
              |  Port 5432    |
              |               |
              |  Database:    |
              |  taskdb       |
              |               |
              +---------------+

How it works:

1. The user interacts with the frontend.
2. JavaScript sends HTTP requests to FastAPI.
3. FastAPI processes incoming requests.
4. Psycopg establishes communication with PostgreSQL.
5. PostgreSQL executes SQL queries.
6. FastAPI returns the results as JSON.
7. JavaScript displays the results in the browser.

Note:
The frontend is still being completed. The architecture represents
the intended local application structure.


# ============================================================
# 4. CURRENT PROJECT STRUCTURE
# ============================================================

Automated Application Deployment with Docker & GitHub Actions/
|
+-- backend/
|   |
|   +-- __init__.py
|   +-- database.py
|   +-- main.py
|
+-- tests/
|   |
|   +-- test_tasks.py              # Upcoming
|
+-- index.html                     # Frontend
|
+-- myenv/                         # Python virtual environment
|
+-- .env                           # Environment variables
|
+-- .gitignore


File responsibilities:

backend/database.py
    Handles PostgreSQL connections and table creation.

backend/main.py
    Contains the FastAPI application, request schemas,
    and CRUD endpoints.

index.html
    Contains the HTML, CSS, and JavaScript frontend.

tests/
    Will contain automated API tests.

.env
    Stores environment variables and database credentials.

.gitignore
    Prevents sensitive and unnecessary files from entering Git.


# ============================================================
# 5. DATABASE LAYER — backend/database.py
# ============================================================

Purpose:

This file handles communication between Python and PostgreSQL.

It contains two main functions:

1. get_connection()
   Establishes a database connection.

2. create_table()
   Creates the tasks table if it does not already exist.


Current implementation:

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


Explanation:

A. Importing dependencies

    import os
    import psycopg

    os:
        Allows Python to access environment variables.

    psycopg:
        PostgreSQL driver used to communicate with the database.

    We are using Psycopg 3, not Psycopg 2.


B. Database connection URL

    DATABASE_URL = os.getenv(
        "DATABASE_URL",
        "postgresql://postgres:<YOUR_PASSWORD>@localhost:5432/taskdb"
    )

    os.getenv() retrieves an environment variable.

    If DATABASE_URL is unavailable, Python uses the default
    local PostgreSQL connection string.

    Later, Docker Compose and AWS will provide this variable
    through their environment configuration.


C. get_connection()

    def get_connection():
        return psycopg.connect(DATABASE_URL)

    Establishes a connection to PostgreSQL.

    We call this function whenever an API endpoint needs
    database access.


D. create_table()

    CREATE TABLE IF NOT EXISTS tasks(...)

    Creates the tasks table if it does not already exist.

    IF NOT EXISTS prevents an error when the table already exists.

    conn.commit() saves the database operation.

    cur.close() closes the cursor.

    conn.close() closes the database connection.


# ============================================================
# 6. DATABASE SCHEMA
# ============================================================

Our application currently uses one PostgreSQL table: tasks.


Table: tasks

| Column      | PostgreSQL Type | Constraint       | Purpose             |
|-------------|-----------------|------------------|---------------------|
| id          | SERIAL          | PRIMARY KEY      | Automatic task ID   |
| title       | VARCHAR(255)    | NOT NULL         | Task title          |
| description | TEXT            | NULLABLE         | Optional details    |
| completed   | BOOLEAN         | DEFAULT FALSE    | Completion status   |


Example records:

| id | title          | description          | completed |
|----|----------------|----------------------|-----------|
| 1  | Learn Docker   | Understand containers| FALSE     |
| 2  | Build API      | Implement FastAPI    | TRUE      |
| 3  | Learn AWS      | Deploy application   | FALSE     |


Important database concepts:

SERIAL:
    Automatically generates an incrementing integer.

PRIMARY KEY:
    Uniquely identifies each task.

NOT NULL:
    Prevents a task from having an empty database title value.

TEXT:
    Stores longer descriptions.

BOOLEAN:
    Stores TRUE or FALSE.

DEFAULT FALSE:
    New tasks are incomplete unless explicitly updated.


# ============================================================
# 7. FASTAPI APPLICATION — backend/main.py
# ============================================================

Purpose:

This file contains:

- FastAPI application initialization.
- Application lifespan management.
- CORS middleware.
- Pydantic request models.
- Health endpoint.
- Task CRUD endpoints.


7.1 APPLICATION INITIALIZATION

Current implementation:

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


Explanation:

FastAPI lifespan manages the application's startup and shutdown.

Code before yield:
    Runs during application startup.

Code after yield:
    Runs during application shutdown.

In our application:

    create_table()

Runs once when FastAPI starts.

This ensures the tasks table exists before the application
starts accepting requests.

The shutdown print statement is currently a placeholder.


Why use lifespan?

The lifespan pattern is the modern way to manage application
startup and shutdown resources.

It can later be used for:

- Database connection pools.
- Cache initialization.
- Background resources.
- Machine learning model loading.


7.2 CORS MIDDLEWARE

Current implementation:

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


Explanation:

CORS stands for Cross-Origin Resource Sharing.

Browsers restrict JavaScript requests between different origins.

For example:

Frontend:
    file:// or http://localhost:5500

Backend:
    http://127.0.0.1:8000

CORS middleware allows the browser to communicate with
the FastAPI backend across these origins.

Current configuration:

allow_origins=["*"]
    Allows requests from all origins.

allow_methods=["*"]
    Allows all HTTP methods.

allow_headers=["*"]
    Allows all request headers.

Important:
This configuration is convenient for local development.

Before production deployment, we must restrict allowed origins
or serve the frontend and backend through the same origin.


7.3 PYDANTIC REQUEST MODELS

Current implementation:

class TaskCreate(BaseModel):
    title: str
    description: str | None = None


class TaskUpdate(BaseModel):
    title: str | None = None
    description: str | None = None
    completed: bool | None = None


Explanation:

Pydantic validates incoming request data.

TaskCreate:
    Used when creating a new task.

    title:
        Required string.

    description:
        Optional string.


TaskUpdate:
    Used when updating an existing task.

    All fields are optional because the frontend may send
    only the fields that need changing.

Example:

    {
        "completed": true
    }

This allows the user to mark a task as completed without
sending the title and description again.


Why inherit from BaseModel?

Pydantic provides:

1. Parsing:
   Converts incoming JSON into Python objects.

2. Validation:
   Checks whether incoming data matches the expected types.

3. Serialization:
   Helps convert Python data into JSON-compatible responses.

FastAPI automatically returns a 422 validation error when
incoming request data is invalid.


7.4 HEALTH ENDPOINT

Implementation:

@app.get("/health")
def health():
    return {"status": "healthy"}


Purpose:

Checks whether the FastAPI application is responding.

Expected response:

{
    "status": "healthy"
}


This endpoint will later be useful for:

- Application health checks.
- Docker health checks.
- Deployment verification.
- Monitoring application availability.


# ============================================================
# 8. CRUD API ENDPOINTS
# ============================================================

CRUD stands for:

C = Create
R = Read
U = Update
D = Delete


Our API currently implements the following endpoints:


| Method | Endpoint          | Purpose                |
|--------|-------------------|------------------------|
| GET    | /health           | Check API availability |
| POST   | /tasks            | Create a task          |
| GET    | /tasks            | Get all tasks          |
| GET    | /tasks/{task_id}  | Get one task           |
| PUT    | /tasks/{task_id}  | Update a task          |
| DELETE | /tasks/{task_id}  | Delete a task          |


8.1 CREATE TASK

Endpoint:

    POST /tasks

Example request:

{
    "title": "Learn Docker",
    "description": "Understand Docker containers"
}

SQL operation:

INSERT INTO tasks (title, description)
VALUES (%s, %s)
RETURNING id, title, description, completed;


Explanation:

- INSERT adds a new record.
- %s represents a parameterized SQL placeholder.
- RETURNING retrieves the inserted record.
- conn.commit() saves the changes.

The endpoint returns the newly created task.


8.2 GET ALL TASKS

Endpoint:

    GET /tasks

SQL operation:

SELECT id, title, description, completed
FROM tasks
ORDER BY id;


Explanation:

- SELECT retrieves database records.
- ORDER BY id sorts tasks by their identifiers.
- fetchall() retrieves all returned records.

The endpoint converts database rows into a list of
JSON-compatible dictionaries.


8.3 GET ONE TASK

Endpoint:

    GET /tasks/{task_id}

Example:

    GET /tasks/1

SQL operation:

SELECT id, title, description, completed
FROM tasks
WHERE id = %s;


Explanation:

- The URL contains the task ID.
- PostgreSQL searches for the matching record.
- fetchone() retrieves the matching row.

If the task does not exist:

    HTTPException(status_code=404)

The API returns:

{
    "detail": "Task not found"
}


8.4 UPDATE TASK

Endpoint:

    PUT /tasks/{task_id}

Example request:

{
    "completed": true
}


Current update strategy:

1. Retrieve the existing task.
2. Check whether the task exists.
3. Keep existing values for omitted fields.
4. Replace fields supplied by the request.
5. Execute the UPDATE query.
6. Return the updated task.

SQL operation:

UPDATE tasks
SET title = %s,
    description = %s,
    completed = %s
WHERE id = %s
RETURNING id, title, description, completed;


Important:

Our current implementation supports partial updates even
though the HTTP method is PUT.

One known limitation is that explicitly setting description
to null is not currently distinguished from omitting it.


8.5 DELETE TASK

Endpoint:

    DELETE /tasks/{task_id}

SQL operation:

DELETE FROM tasks
WHERE id = %s
RETURNING id;


Explanation:

- DELETE removes the selected task.
- RETURNING confirms which record was deleted.
- If no record is returned, the API responds with 404.

Successful response:

{
    "message": "Task deleted successfully"
}


# ============================================================
# 9. IMPORTANT BACKEND CONCEPTS LEARNED
# ============================================================

| Concept                  | Where Used                    |
|--------------------------|-------------------------------|
| FastAPI application      | FastAPI()                     |
| Lifespan management      | startup_logic()               |
| Context manager          | asynccontextmanager           |
| CORS                     | CORSMiddleware                |
| Middleware               | add_middleware()              |
| Pydantic validation      | TaskCreate, TaskUpdate        |
| Database connection      | psycopg.connect()             |
| Database cursor          | conn.cursor()                 |
| SQL execution            | cur.execute()                 |
| Parameterized SQL        | %s placeholders               |
| SQL injection prevention | Parameterized queries         |
| INSERT                   | POST /tasks                   |
| SELECT                   | GET /tasks                    |
| UPDATE                   | PUT /tasks/{task_id}          |
| DELETE                   | DELETE /tasks/{task_id}       |
| fetchone()               | Retrieve one database row     |
| fetchall()               | Retrieve multiple rows        |
| RETURNING                | Retrieve affected database row|
| commit()                 | Save database changes         |
| HTTPException            | Handle HTTP errors            |
| os.getenv()              | Environment configuration     |


# ============================================================
# 10. SECURITY AND CODE QUALITY
# ============================================================

The following improvements should be completed before deployment.


10.1 MOVE DATABASE CREDENTIALS INTO ENVIRONMENT VARIABLES

Do not hardcode the actual database password in Python files.

Use:

DATABASE_URL=postgresql://postgres:<YOUR_PASSWORD>@localhost:5432/taskdb

Store this in .env.

Later, Docker Compose and GitHub Actions will provide
environment variables through their configuration.


10.2 CREATE A .gitignore FILE

Add:

myenv/
.env
__pycache__/
*.pyc
.pytest_cache/
.venv/


This prevents sensitive credentials and unnecessary files
from entering the Git repository.


10.3 DATABASE CONNECTION CLEANUP

Current implementation manually closes connections:

    conn.close()
    cur.close()

Problem:

If a database query raises an exception, the cleanup
statements may never execute.

Improvement:

Use Psycopg 3 context managers.

Example:

    with psycopg.connect(DATABASE_URL) as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT * FROM tasks;"
            )

The context managers handle transaction completion and
resource cleanup.

We should apply this pattern consistently across the
database functions and endpoints.


10.4 INPUT VALIDATION

Current TaskCreate accepts strings without explicit
minimum or maximum length restrictions.

We should eventually add:

    from pydantic import BaseModel, Field

    class TaskCreate(BaseModel):
        title: str = Field(min_length=1, max_length=255)
        description: str | None = None

This ensures task titles are not empty and do not exceed
the database column's 255-character limit.


10.5 CORS RESTRICTION

Current:

    allow_origins=["*"]

This is acceptable during local development.

Before deployment, restrict allowed origins to the actual
frontend origin, or serve the frontend and backend through
Nginx on the same origin.


10.6 FRONTEND API URL

Current frontend configuration:

    const BASE_URL = "http://127.0.0.1:8000";

This works locally.

During deployment, we will change the configuration so
the frontend communicates with the deployed backend.

Our planned approach is to serve the frontend through Nginx
and use the same origin for API requests.


# ============================================================
# 11. CURRENT TESTING RESULTS
# ============================================================

The FastAPI application was started locally using Uvicorn.

Command:

    uvicorn backend.main:app --reload


Observed server logs:

    INFO: 127.0.0.1 - "GET /tasks HTTP/1.1" 200 OK

    INFO: 127.0.0.1 - "OPTIONS /tasks HTTP/1.1" 200 OK

    INFO: 127.0.0.1 - "POST /tasks HTTP/1.1" 200 OK

    INFO: 127.0.0.1 - "GET /tasks HTTP/1.1" 200 OK

    INFO: 127.0.0.1 - "DELETE /tasks/1 HTTP/1.1" 200 OK

    INFO: 127.0.0.1 - "GET /tasks HTTP/1.1" 200 OK


What these results indicate:

200 OK:
    The request was successfully processed.

OPTIONS:
    Browser preflight request associated with CORS.

POST:
    Task creation endpoint was reached successfully.

GET:
    Task retrieval endpoint was reached successfully.

DELETE:
    Task deletion endpoint was reached successfully.


The application also restarted successfully after Uvicorn
detected changes in backend/database.py.


# ============================================================
# 12. FRONTEND — index.html
# ============================================================

Purpose:

The frontend provides a simple dashboard for interacting
with the Task Management API.

It uses:

- HTML for structure.
- CSS for styling.
- JavaScript for API communication.
- Fetch API for HTTP requests.


Planned frontend features:

1. API status badge.
2. Total task counter.
3. Pending task counter.
4. Completed task counter.
5. Create task form.
6. All / Pending / Completed filters.
7. Search functionality.
8. Task cards.
9. Completion checkbox.
10. Edit task modal.
11. Delete task button.
12. Toast notifications.


JavaScript will communicate with FastAPI using:

    const BASE_URL = "http://127.0.0.1:8000";

    const API_URL = `${BASE_URL}/tasks`;


Example API request:

    fetch(API_URL, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            title: "Learn Docker",
            description: "Understand containers"
        })
    });


Frontend completion is still pending.

We will finish the HTML/CSS/JavaScript integration and
test all operations through the browser before moving
to Docker.


# ============================================================
# 13. KNOWN ISSUES AND ACTION ITEMS
# ============================================================

| No. | Issue                              | Priority |
|-----|------------------------------------|----------|
| 1   | Move database credentials to .env | Critical |
| 2   | Create and verify .gitignore       | Critical |
| 3   | Rotate exposed database password   | Critical |
| 4   | Improve connection cleanup         | High     |
| 5   | Add input validation               | High     |
| 6   | Restrict CORS before deployment    | High     |
| 7   | Complete frontend integration      | High     |
| 8   | Add automated Pytest tests         | High     |
| 9   | Add created_at timestamp           | Medium   |
| 10  | Add updated_at timestamp           | Medium   |
| 11  | Improve nullable update handling   | Low      |
| 12  | Add proper API error handling      | Medium   |


# ============================================================
# 14. NEXT STEPS — DAY 2
# ============================================================

We will continue from the current project state.


STEP 1 — FINISH THE FRONTEND

- Complete the HTML structure.
- Finish CSS styling.
- Complete JavaScript functions.
- Connect all frontend actions to FastAPI.
- Test task creation and retrieval.
- Test task completion and editing.
- Test task deletion.


STEP 2 — IMPROVE BACKEND

- Move database URL into .env.
- Verify .gitignore.
- Improve database connection cleanup.
- Add title validation.
- Improve error handling.
- Review CORS configuration.


STEP 3 — ADD PYTEST TESTS

Create tests/test_tasks.py.

Test cases:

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

Use a separate test database so automated tests do not
accidentally modify development data.


STEP 4 — COMPLETE MILESTONE 1

Verify:

- FastAPI starts successfully.
- PostgreSQL connection works.
- Table creation works.
- CRUD operations work.
- Frontend communicates with the API.
- Tests pass.
- Data persists in PostgreSQL.


STEP 5 — START MILESTONE 2

Once Milestone 1 is complete, begin Dockerization.

Planned tasks:

1. Understand Docker fundamentals.
2. Write Dockerfile.
3. Create .dockerignore.
4. Create docker-compose.yml.
5. Containerize FastAPI.
6. Run PostgreSQL as a container.
7. Configure environment variables.
8. Configure Docker networking.
9. Configure persistent database volumes.
10. Add health checks.


# ============================================================
# 15. PROJECT ROADMAP
# ============================================================

MILESTONE 1 — BUILD THE APPLICATION

    FastAPI
       |
    PostgreSQL
       |
    CRUD API
       |
    Frontend
       |
    Pytest

    Status: In progress


MILESTONE 2 — DOCKERIZATION

    FastAPI
       |
    Dockerfile
       |
    Docker Compose
       |
    PostgreSQL Container
       |
    Persistent Volume

    Status: Upcoming


MILESTONE 3 — AWS DEPLOYMENT

    AWS Account
       |
    Ubuntu EC2
       |
    Docker Installation
       |
    Application Deployment
       |
    Nginx Reverse Proxy

    Status: Upcoming


MILESTONE 4 — CI/CD AUTOMATION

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

    Status: Upcoming


MILESTONE 5 — FINAL VERIFICATION

    Application Testing
       |
    Deployment Verification
       |
    Documentation
       |
    Security Review
       |
    AWS Cost Review

    Status: Upcoming


# ============================================================
# 16. LOCAL DEVELOPMENT COMMANDS
# ============================================================

ACTIVATE VIRTUAL ENVIRONMENT

Windows PowerShell:

    .\myenv\Scripts\Activate.ps1

Linux / macOS:

    source myenv/bin/activate


START FASTAPI:

    uvicorn backend.main:app --reload


OPEN SWAGGER API DOCUMENTATION:

    http://127.0.0.1:8000/docs


OPEN ALTERNATIVE API DOCUMENTATION:

    http://127.0.0.1:8000/redoc


HEALTH CHECK:

    http://127.0.0.1:8000/health


RUN TESTS (AFTER TESTS ARE CREATED):

    pytest -v


FRONTEND:

    Open index.html in the browser.


# ============================================================
# 17. IMPORTANT PROJECT DECISIONS
# ============================================================

1. Keep the application simple.

   We are not building a complex enterprise application.
   The main purpose is to demonstrate DevOps practices.


2. Use raw Psycopg 3.

   We will use direct SQL queries instead of introducing
   SQLAlchemy ORM models.

   This keeps the database layer straightforward.


3. Use PostgreSQL.

   PostgreSQL will initially run locally and later as a
   Docker Compose service alongside FastAPI.


4. Use Docker Compose.

   Docker Compose will manage the FastAPI and PostgreSQL
   containers together.


5. Use AWS EC2.

   EC2 will host the Dockerized application.


6. Use Docker Hub.

   Docker Hub will store our built container images.


7. Use GitHub Actions.

   GitHub Actions will automate testing, image building,
   security scanning, publishing, and deployment.


8. Avoid unnecessary complexity.

   No Kubernetes, Terraform, microservices, or AWS RDS
   in the initial project scope.


# ============================================================
# 18. DAY 1 COMPLETION SUMMARY
# ============================================================

Completed:

[✓] Python development environment prepared.
[✓] FastAPI application created.
[✓] PostgreSQL database connected.
[✓] Automatic table creation implemented.
[✓] Task table schema designed.
[✓] Pydantic request models created.
[✓] Health endpoint implemented.
[✓] Create task endpoint implemented.
[✓] Get all tasks endpoint implemented.
[✓] Get one task endpoint implemented.
[✓] Update task endpoint implemented.
[✓] Delete task endpoint implemented.
[✓] Local API requests tested.
[✓] Uvicorn server running successfully.

Remaining:

[ ] Complete HTML frontend.
[ ] Complete CSS styling.
[ ] Complete JavaScript API integration.
[ ] Test all CRUD operations through the browser.
[ ] Improve database connection cleanup.
[ ] Move credentials into .env.
[ ] Verify .gitignore.
[ ] Add Pytest tests.
[ ] Complete Milestone 1.


# ============================================================
# LEARNING APPROACH
# ============================================================

For every milestone, follow this process:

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


We will understand each technology before using it.

We will not blindly copy commands.

We will test each component before introducing the next one.

The objective is to finish with a working, deployable,
Dockerized FastAPI application and a practical CI/CD pipeline.


# ============================================================
# END OF DAY 1 DOCUMENTATION
# ============================================================