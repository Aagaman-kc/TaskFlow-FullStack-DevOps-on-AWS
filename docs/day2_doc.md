# Task Management API
## Day 2 — Dockerizing the Application

> **Project:** Automated Application Deployment with Docker & GitHub Actions  
> **Milestone:** 2 — Dockerize the Application  
> **Date:** December 6, 2026  
> **Status:** Docker image builds successfully, standalone container tested, Docker Compose running FastAPI and PostgreSQL, and persistence verified.

---

## 1. Overview

Today, we took the working FastAPI + PostgreSQL application and packaged it into two Docker containers:

1. **App container:** Runs the FastAPI application.
2. **Database container:** Runs PostgreSQL.

We connected both containers using Docker Compose.

Previously, the application ran directly on the local machine. Now, it runs using:

```bash
docker compose up -d
```

We also configured a named Docker volume to ensure that PostgreSQL data survives container recreation.

### What We Accomplished

| Task | Status |
|---|---|
| Fixed the `$` password URL-encoding issue using `%24` | Completed |
| Created `.dockerignore` | Completed |
| Created single-stage `Dockerfile` | Completed |
| Built Docker image successfully | Completed |
| Ran image independently | Completed |
| Verified Swagger UI inside the container | Completed |
| Tested host PostgreSQL connectivity using `host.docker.internal` | Completed |
| Created `docker-compose.yml` | Completed |
| Configured FastAPI and PostgreSQL services | Completed |
| Configured named PostgreSQL volume | Completed |
| Added PostgreSQL health check | Completed |
| Configured `depends_on: service_healthy` | Completed |
| Verified database persistence | Completed |
| Created `.env` and `.env.example` | Completed |
| Updated `.gitignore` | Completed |
| Moved Compose credentials into `.env` | Completed |

### What We Deliberately Did Not Do

Today's scope was Docker packaging and orchestration only.

We did not work on:

- AWS deployment.
- Nginx configuration.
- CI/CD automation.
- Production CORS restrictions.
- Changes to the Python application code.

---

## 2. Architecture — Before and After Docker

### 2.1 Before Docker

Previously, both FastAPI and PostgreSQL were running directly on the host machine.

```text
       LOCAL MACHINE

       +------------------+
       |                  |
       |     FastAPI      |
       |     Uvicorn      |
       |     Port 8000    |
       |                  |
       +--------+---------+
                |
                | localhost:5432
                |
                v
       +------------------+
       |                  |
       |   PostgreSQL     |
       |   Port 5432      |
       |                  |
       +------------------+
```

### 2.2 After Docker Compose

Now, both services run inside separate containers connected through a Docker-managed network.

```text
       DOCKER COMPOSE

  +------------------------------------------+
  |            Docker Network                |
  |                                          |
  |   +------------------+                   |
  |   |                  |                   |
  |   |   APP CONTAINER  |                   |
  |   |                  |                   |
  |   |   FastAPI        |                   |
  |   |   Port 8000      |                   |
  |   |                  |                   |
  |   +--------+---------+                   |
  |            |                             |
  |            | db:5432                     |
  |            |                             |
  |            v                             |
  |   +------------------+                   |
  |   |                  |                   |
  |   |   DB CONTAINER   |                   |
  |   |                  |                   |
  |   |   PostgreSQL 16  |                   |
  |   |   Port 5432      |                   |
  |   |                  |                   |
  |   +--------+---------+                   |
  |            |                             |
  |            v                             |
  |       Named Volume                       |
  |          pgdata                          |
  |                                          |
  +------------------------------------------+

          |
          |
          v
     HOST MACHINE
     Port 8000
          |
          v
      Web Browser
```

### Important Concept: Container Networking

Inside a Docker container, `localhost` refers to the container itself, not the host machine or another container.

Therefore, the FastAPI container cannot connect to PostgreSQL using:

```text
localhost:5432
```

Instead, Docker Compose provides service-name-based DNS.

Our database service is named `db`, so FastAPI connects using:

```text
db:5432
```

The database URL inside the application container becomes:

```text
postgresql://postgres:<PASSWORD>@db:5432/taskdb
```

**Key takeaway:** The Python code does not need to change. Only the database configuration changes between environments.

---

## 3. Questions Resolved — Day 1 to Day 2

### Q1. What should we do with PostgreSQL now that FastAPI is inside Docker?

We should run PostgreSQL inside its own Docker container.

Both containers communicate through a shared Docker Compose network.

The host machine's PostgreSQL instance is no longer required by the Compose application.

### Q2. When do we change `DATABASE_URL`, `os.getenv()`, and CORS?

The same Python application can run in different environments by changing its configuration.

| Environment | DATABASE_URL Source | CORS Configuration |
|---|---|---|
| Local development | Default fallback in `database.py` | Wildcard for local development |
| Docker Compose | Environment variables from `.env` | Unchanged |
| AWS deployment | `.env` on EC2 | Restrict appropriately |
| CI/CD | Server environment configuration | Same as AWS |

Our existing Python configuration:

```python
DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql://postgres:<PASSWORD>@localhost:5432/taskdb"
)
```

This pattern allows the same application code to run locally, inside Docker, and on AWS.

Only the source of the environment variable changes.

### Q3. Why do we still need a Dockerfile if Docker Compose can pull images?

Because our application is custom code.

**PostgreSQL:**

We can directly use the official image:

```yaml
image: postgres:16-alpine
```

Docker pulls it from Docker Hub.

**FastAPI:**

Our application does not have a pre-built public image containing our code.

We need to define how its image should be constructed using a Dockerfile.

Docker Compose uses:

```yaml
build:
  context: ./backend
  dockerfile: Dockerfile
```

This tells Compose to build our custom FastAPI image.

**Remember:**

- Dockerfile defines how an image is built.
- Docker Compose defines how multiple containers are configured and run.

---

## 4. Standalone Container Testing

Before creating Docker Compose, we tested the FastAPI image independently.

For this learning step, the container connected to PostgreSQL running on the host machine.

### Command

```bash
docker run --rm -p 8000:8000 \
  --add-host=host.docker.internal:host-gateway \
  -e "DATABASE_URL=postgresql://postgres:<URL_ENCODED_PASSWORD>@host.docker.internal:5432/taskdb" \
  task_app_backend:1.0
```

### Understanding the Flags

| Flag | Purpose |
|---|---|
| `--rm` | Automatically removes the container after it stops |
| `-p 8000:8000` | Maps host port 8000 to container port 8000 |
| `--add-host` | Maps `host.docker.internal` to the Docker host gateway |
| `-e` | Defines an environment variable inside the container |
| `DATABASE_URL` | Supplies the PostgreSQL connection string |
| `task_app_backend:1.0` | Specifies the image and tag |

### Why `host.docker.internal`?

Containers normally have their own network environments.

To connect to PostgreSQL running directly on the host, we need a way for the container to reach the host machine.

On Linux, `host.docker.internal` is not always available automatically.

This flag provides the mapping:

```bash
--add-host=host.docker.internal:host-gateway
```

This was a temporary learning and debugging technique.

The final solution is to run PostgreSQL as another container and connect through the Compose network.

### Verification

We opened:

```text
http://localhost:8000/docs
```

Swagger UI loaded successfully and the API endpoints were reachable.

### What This Test Proved

- The Dockerfile builds correctly.
- The FastAPI application starts inside Docker.
- Uvicorn serves requests correctly.
- The application can connect to PostgreSQL when networking is configured.

This allowed us to isolate application-image problems from container-networking problems before introducing Compose.

---

## 5. Dockerfile

Our Dockerfile defines how to package the FastAPI application.

### Current Dockerfile

```dockerfile
FROM python:3.12-slim

WORKDIR /app

COPY requirements.txt .

RUN pip install --no-cache-dir -r requirements.txt

COPY main.py database.py ./

EXPOSE 8000

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
```

### Understanding Each Instruction

| Instruction | Purpose |
|---|---|
| `FROM` | Defines the base image |
| `WORKDIR` | Sets the working directory inside the image |
| `COPY` | Copies files into the image |
| `RUN` | Executes commands during image building |
| `EXPOSE` | Documents the application's listening port |
| `CMD` | Defines the default container startup command |

### 5.1 Base Image

```dockerfile
FROM python:3.12-slim
```

We use Python 3.12 slim instead of the full Python image.

Reasons:

- Smaller image size.
- Less unnecessary software.
- Faster image transfer.
- Reduced storage requirements.

### 5.2 Working Directory

```dockerfile
WORKDIR /app
```

Sets `/app` as the working directory inside the container.

Subsequent commands execute relative to this directory.

### 5.3 Dependency Installation

```dockerfile
COPY requirements.txt .

RUN pip install --no-cache-dir -r requirements.txt
```

We copy `requirements.txt` before copying application code.

**Why? Docker Layer Caching**

Docker caches build layers.

If we modify only `main.py`, the dependencies have not changed.

Docker can reuse the previously installed dependency layer instead of reinstalling everything.

This makes rebuilds faster.

`--no-cache-dir` prevents pip from storing unnecessary package download caches inside the image.

### 5.4 Copy Application Files

```dockerfile
COPY main.py database.py ./
```

Copies the application files into `/app`.

Our current build context is `./backend`, so the files are located directly inside the image's `/app` directory.

### 5.5 Expose Port

```dockerfile
EXPOSE 8000
```

Documents that the application listens on port 8000.

Important: `EXPOSE` does not publish the port to the host.

Port publishing happens through `docker run -p` or the Compose `ports` configuration.

### 5.6 Start Uvicorn

```dockerfile
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
```

The important part is:

```text
--host 0.0.0.0
```

Uvicorn normally binds to `127.0.0.1`.

Inside a container, that would make the application inaccessible through the container's external network interface.

Binding to `0.0.0.0` allows connections through all container network interfaces.

### 5.7 Why a Single-Stage Build?

We deliberately used a single-stage Docker build.

A multi-stage build is useful when an application has a separate build process, such as compiling binaries or building frontend assets.

Our current Python application does not need that complexity.

A single-stage build is appropriate for this project.

### Important Note: Dockerfile CMD and Build Context

Our current configuration assumes:

```yaml
build:
  context: ./backend
```

Therefore:

```dockerfile
COPY main.py database.py ./
```

places the files at:

```text
/app/main.py
/app/database.py
```

The startup command must consequently use:

```dockerfile
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
```

If we later change the build context to the repository root, the files may instead be located at:

```text
/app/backend/main.py
/app/backend/database.py
```

In that case, the startup command must be adjusted:

```dockerfile
CMD ["uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8000"]
```

**The build context, COPY instructions, and Uvicorn import path must always agree.**

We still have an open item to verify which layout the current running image actually uses.

---

## 6. `.dockerignore`

The `.dockerignore` file is located inside the Docker build context:

```text
backend/
├── Dockerfile
├── main.py
├── database.py
├── requirements.txt
└── .dockerignore
```

### Current Configuration

```dockerignore
__pycache__/
*.pyc
.pytest_cache/
.env
```

### Why Do We Need It?

Docker sends the build context to the Docker daemon during image building.

Without `.dockerignore`, unnecessary files may be included.

| File / Directory | Reason to Exclude |
|---|---|
| `__pycache__/` | Python cache files |
| `*.pyc` | Compiled Python files |
| `.pytest_cache/` | Test cache |
| `.env` | Prevent secrets from entering the image |

A particularly important rule:

**Never copy `.env` into a Docker image.**

Anyone who can inspect the image may be able to extract files included in its layers.

`.gitignore` and `.dockerignore` solve different problems:

- `.gitignore` controls what Git tracks.
- `.dockerignore` controls what enters the Docker build context.

Both are necessary.

---

## 7. Docker Compose

Docker Compose allows us to manage multiple related containers through one YAML configuration.

Instead of manually running separate `docker run` commands, we define the services in `docker-compose.yml`.

### Current Configuration

```yaml
services:
  db:
    image: postgres:16-alpine

    environment:
      POSTGRES_USER: ${POSTGRES_USER}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
      POSTGRES_DB: ${POSTGRES_DB}

    volumes:
      - pgdata:/var/lib/postgresql/data

    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${POSTGRES_USER} -d ${POSTGRES_DB}"]
      interval: 3s
      timeout: 3s
      retries: 10

  app:
    build:
      context: ./backend
      dockerfile: Dockerfile

    ports:
      - "8000:8000"

    environment:
      DATABASE_URL: postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@db:5432/${POSTGRES_DB}

    depends_on:
      db:
        condition: service_healthy

volumes:
  pgdata:
```

### 7.1 Database Service

```yaml
db:
  image: postgres:16-alpine

  environment:
    POSTGRES_USER: ${POSTGRES_USER}
    POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
    POSTGRES_DB: ${POSTGRES_DB}

  volumes:
    - pgdata:/var/lib/postgresql/data
```

The `db` service runs PostgreSQL.

| Configuration | Purpose |
|---|---|
| `image` | Uses the official PostgreSQL image |
| `POSTGRES_USER` | Initial database user |
| `POSTGRES_PASSWORD` | Initial database password |
| `POSTGRES_DB` | Initial database name |
| `volumes` | Persists database files |

We do not need to build a PostgreSQL image ourselves.

Docker pulls the official image from Docker Hub.

### 7.2 App Service

```yaml
app:
  build:
    context: ./backend
    dockerfile: Dockerfile

  ports:
    - "8000:8000"

  environment:
    DATABASE_URL: postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@db:5432/${POSTGRES_DB}
```

The `app` service builds and runs our custom FastAPI image.

The most important configuration is:

```yaml
DATABASE_URL: postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@db:5432/${POSTGRES_DB}
```

Notice:

```text
@db:5432
```

We use `db` instead of `localhost` because `db` is the Compose service name.

Docker's internal DNS resolves that name to the database container.

### 7.3 Why Is PostgreSQL Port 5432 Not Published?

Notice that our database service does not contain:

```yaml
ports:
  - "5432:5432"
```

This is intentional.

FastAPI communicates with PostgreSQL through the internal Docker network.

The host machine does not need direct access to PostgreSQL for the application to work.

This reduces unnecessary network exposure.

Our FastAPI application is exposed through:

```yaml
ports:
  - "8000:8000"
```

The browser can access the API through the host's port 8000.

---

## 8. Health Checks and Container Startup Order

One important problem in multi-container applications is startup timing.

PostgreSQL may take a few seconds to initialize.

If FastAPI starts immediately, it may try to connect before PostgreSQL is ready.

This can produce:

```text
Connection refused
```

### 8.1 The Problem

The short form of `depends_on`:

```yaml
depends_on:
  - db
```

Only ensures that the database container starts before the application container.

It does not guarantee that PostgreSQL is ready to accept connections.

### 8.2 The Solution — Health Check

We added:

```yaml
healthcheck:
  test: ["CMD-SHELL", "pg_isready -U ${POSTGRES_USER} -d ${POSTGRES_DB}"]
  interval: 3s
  timeout: 3s
  retries: 10
```

### Understanding the Configuration

| Field | Meaning |
|---|---|
| `test` | Command used to check PostgreSQL readiness |
| `interval` | Time between health checks |
| `timeout` | Maximum duration of one check |
| `retries` | Number of failed checks before unhealthy status |

The command:

```bash
pg_isready -U postgres -d taskdb
```

checks whether PostgreSQL is accepting connections.

Exit code `0` indicates that PostgreSQL is ready.

### 8.3 Application Dependency

We also configured:

```yaml
depends_on:
  db:
    condition: service_healthy
```

This tells Compose not to start the application service until the database reports healthy.

### Verification

Using:

```bash
docker compose ps
```

We observed output indicating:

```text
app-1    Up
db-1     Up (healthy)
```

This confirmed that:

- The FastAPI container was running.
- The PostgreSQL container was healthy.
- The application was configured to wait for database readiness.

---

## 9. Named Volumes — PostgreSQL Persistence

Containers are designed to be replaceable.

If we remove a database container, its writable container filesystem is removed too.

Without persistent storage, database records can disappear when the container is recreated.

We solved this using a named Docker volume.

### 9.1 Volume Configuration

Inside the database service:

```yaml
volumes:
  - pgdata:/var/lib/postgresql/data
```

At the bottom of the Compose file:

```yaml
volumes:
  pgdata:
```

### What Does `pgdata:` Mean?

The empty top-level declaration creates a named volume using Docker's default local volume driver.

Docker manages the physical storage location.

On Linux, the location is commonly under:

```text
/var/lib/docker/volumes/
```

### Why Declare the Volume Explicitly?

It makes the volume:

- Clearly identifiable.
- Managed by the Compose project.
- Easy to inspect.
- Available for future configuration.

For our project, the empty declaration is sufficient.

### Named Volume vs. Bind Mount

| Type | Description |
|---|---|
| Named volume | Docker manages the storage location |
| Bind mount | Maps a specific host filesystem path into a container |

We chose a named volume because PostgreSQL data should be managed independently of the container lifecycle.

### 9.2 Persistence Test

We ran:

```bash
docker compose down
```

Then:

```bash
docker compose up -d
```

Our database records were still available.

This demonstrated persistence across container recreation.

### Important Difference Between Commands

| Command | Effect |
|---|---|
| `docker compose down` | Removes containers and network, preserves named volumes |
| `docker compose down -v` | Also removes Compose-managed named volumes |

### Remaining Destructive Test

We have not yet performed the destructive test.

To prove that the volume is responsible for persistence, we can:

```bash
docker compose down -v
docker compose up -d
```

The old database data should be gone because the named volume was deleted.

**Warning:** `down -v` is destructive. It deletes the Compose-managed database volume and its stored data.

Only run it when you are comfortable losing the current development database records.

---

## 10. Environment Variables and Secret Management

We moved database credentials out of `docker-compose.yml` and into `.env`.

This makes the configuration easier to maintain and safer to commit to Git.

### 10.1 `.env`

```env
POSTGRES_USER=postgres
POSTGRES_PASSWORD=taskflow_dev_password
POSTGRES_DB=taskdb
```

This file contains the actual local development configuration.

It must never be committed to Git.

### 10.2 `.env.example`

```env
POSTGRES_USER=postgres
POSTGRES_PASSWORD=CHANGEME
POSTGRES_DB=taskdb
```

This file is safe to commit because it contains placeholders rather than real credentials.

It documents which variables are required.

### 10.3 `.gitignore`

```gitignore
# Environment and secrets
.env
.env.*
!.env.example

# Virtual environments
myenv/
venv/
.venv/
env/

# Python cache
__pycache__/
*.pyc
.pytest_cache/
```

### Why Is This Important?

The `.env` file should remain local.

The `.env.example` file tells other developers how to configure the application without exposing credentials.

A developer can initialize their environment using:

```bash
cp .env.example .env
```

Then they can edit `.env` with their own values.

### How Does Docker Compose Read `.env`?

Docker Compose automatically reads a `.env` file located in the project directory for variable substitution.

For example:

```yaml
POSTGRES_USER: ${POSTGRES_USER}
POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
POSTGRES_DB: ${POSTGRES_DB}
```

Compose replaces these placeholders with the values from `.env`.

This keeps credentials out of the committed YAML configuration.

### Important Note About Special Characters

Special characters in passwords can cause parsing or URL-encoding problems.

For database URLs, characters such as `$`, `@`, `:`, `/`, and `%` may need appropriate handling.

The `$` character caused an issue during our earlier connection testing.

We resolved the URL issue by using `%24` as its URL-encoded representation.

For this development project, a simple password format without URL-reserved characters avoids unnecessary configuration problems.

---

## 11. Bug Found and Fixed — Duplicate `depends_on`

During the first Compose configuration, we accidentally included both the short and long forms of `depends_on`.

### Incorrect Configuration

```yaml
depends_on:
  - db

depends_on:
  db:
    condition: service_healthy
```

This creates duplicate YAML keys.

Depending on the YAML parser, one key may override the other or the configuration may be rejected.

### Correct Configuration

Keep only the long form:

```yaml
depends_on:
  db:
    condition: service_healthy
```

### Lesson Learned

When replacing a configuration with a stricter version, remove the old configuration.

Do not simply add the new configuration on top of it.

---

## 12. Milestone 2 Verification Checklist

### Dockerfile and Image

- [x] Dockerfile created.
- [x] Docker image builds successfully.
- [x] Standalone container runs.
- [x] Swagger UI accessible from browser.
- [x] FastAPI starts inside the container.

### Docker Compose

- [x] PostgreSQL service configured.
- [x] FastAPI service configured.
- [x] Both services use the Compose network.
- [x] FastAPI connects to PostgreSQL using `db`.
- [x] Database port is not unnecessarily published to the host.
- [x] PostgreSQL health check configured.
- [x] Application waits for database health.

### Persistence

- [x] Named volume configured.
- [x] Database data survives `docker compose down`.
- [x] Data available after `docker compose up -d`.
- [ ] Destructive `down -v` test.

### Configuration and Security

- [x] `.env` created.
- [x] `.env.example` created.
- [x] `.gitignore` updated.
- [x] Compose credentials moved into environment variables.
- [x] `.env` excluded from Git.
- [ ] Production CORS restrictions.
- [ ] Verify Docker build context and Uvicorn command alignment.

---

## 13. Known Issues and Open Items

| No. | Issue | Location | Priority |
|---:|---|---|---|
| 1 | Verify Dockerfile CMD against Compose build context | Dockerfile / Compose | Medium |
| 2 | Destructive `down -v` persistence test not performed | Docker operations | Medium |
| 3 | Development dependencies are included in runtime requirements | requirements.txt | Low |
| 4 | CORS still allows all origins | `backend/main.py` | High |
| 5 | Frontend API URL is hardcoded to localhost | `index.html` | High |
| 6 | No strict environment validation | `backend/database.py` | Low |
| 7 | Database connection cleanup improvements remain | `backend/main.py` | High |

### Issue 1 — Dockerfile and Compose Context

Verify that:

```yaml
context: ./backend
```

matches:

```dockerfile
COPY main.py database.py ./
```

and:

```dockerfile
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
```

All three must agree.

### Issue 2 — Persistence Verification

Perform the destructive volume test only when the development database can safely be erased.

### Issue 3 — Requirements

Currently, `requirements.txt` includes development dependencies such as Pytest and HTTPX.

We can revisit dependency separation later without unnecessarily complicating today's Docker work.

### Issue 4 — CORS

The wildcard CORS configuration must be restricted before production deployment.

### Issue 5 — Frontend URL

The current frontend still points to:

```javascript
const BASE_URL = "http://127.0.0.1:8000";
```

This must be updated when we deploy behind Nginx.

---

## 14. What's Next — Milestone 3: AWS Deployment

Now that the application runs inside Docker Compose, the next objective is to deploy it to AWS EC2.

### Step 1 — Launch EC2

- Launch an Ubuntu EC2 instance.
- Configure the security group.
- Connect through SSH.

### Step 2 — Install Docker

Install Docker Engine and the Docker Compose plugin.

Verify the installation:

```bash
docker --version
docker compose version
```

### Step 3 — Transfer the Application

Clone the project repository:

```bash
git clone <YOUR_GITHUB_REPOSITORY>
cd task-management-aws
```

Create the production `.env` file on the EC2 server.

Do not commit or upload real secrets into the public repository.

### Step 4 — Start the Application

```bash
docker compose up -d --build
```

Verify:

```bash
docker compose ps
```

Inspect application logs:

```bash
docker compose logs -f app
```

Inspect database logs:

```bash
docker compose logs -f db
```

### Step 5 — Install and Configure Nginx

Nginx will act as a reverse proxy.

The planned architecture:

```text
             INTERNET
                 |
                 v
          +-------------+
          |             |
          |    Nginx    |
          |    Port 80  |
          |             |
          +------+------+
                 |
                 | Reverse Proxy
                 |
                 v
          +-------------+
          |             |
          |   FastAPI   |
          |   Port 8000 |
          |             |
          +------+------+
                 |
                 v
          +-------------+
          |             |
          | PostgreSQL  |
          | Port 5432   |
          |             |
          +-------------+
```

Nginx will:

- Serve the frontend.
- Forward API requests to FastAPI.
- Provide a single public entry point.

### Step 6 — Update Frontend and CORS

- Change the frontend API URL to use the deployed same-origin endpoint.
- Restrict CORS appropriately.
- Verify API communication through Nginx.

### Step 7 — Verify Deployment

Open the EC2 public IP in the browser.

Verify:

- Frontend loads.
- Swagger UI is reachable through the intended API route.
- FastAPI responds correctly.
- PostgreSQL connection works.
- CRUD operations work.
- Database persistence works.

**Important:** Do not start Milestone 4 (CI/CD) until the application is reachable and healthy on EC2 through Nginx.

---

## 15. Docker Command Cheatsheet

### 15.1 Build and Run Standalone

```bash
# Build the FastAPI image
docker build -t task_app_backend:1.0 ./backend

# Run the image
docker run --rm -p 8000:8000 task_app_backend:1.0
```

### 15.2 Docker Compose Workflow

```bash
# Build and start all services
docker compose up -d --build

# Check container status
docker compose ps

# Follow FastAPI logs
docker compose logs -f app

# Follow PostgreSQL logs
docker compose logs -f db

# Stop containers and remove network
# Named volumes are preserved
docker compose down

# Start the application again
docker compose up -d

# Destructively remove containers, network and named volumes
docker compose down -v
```

### 15.3 Inspect Docker Volumes

```bash
# List volumes
docker volume ls

# Inspect a named volume
docker volume inspect <project>_pgdata
```

### 15.4 Access PostgreSQL Inside the Container

```bash
docker exec -it <db-container> psql -U postgres -d taskdb
```

Inside PostgreSQL:

```sql
-- List tables
\dt

-- View tasks
SELECT * FROM tasks;

-- Exit PostgreSQL
\q
```

---

## 16. Overall Project Roadmap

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

**Status:** Backend implemented; frontend and automated testing remain.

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

**Status:** Core Dockerization completed; remaining verification items listed above.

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
- AWS cost review.
- Resource cleanup.

**Status:** Upcoming.

---

## 17. Day 2 Learning Summary

Today we learned how to package and run a multi-container application.

| Concept | What We Learned |
|---|---|
| Dockerfile | Defines how to build a custom application image |
| Docker image | Packages application code and dependencies |
| Container | Runs an image as an isolated process |
| Docker Compose | Manages multiple related containers |
| Build context | Determines which files Docker can access during a build |
| Layer caching | Avoids rebuilding unchanged image layers |
| Port mapping | Connects host ports to container ports |
| Container networking | Allows containers to communicate |
| Service discovery | Uses service names such as `db` |
| Environment variables | Separates configuration from application code |
| Health checks | Determine whether a service is ready |
| `depends_on` | Controls service startup dependencies |
| Named volumes | Preserve database data beyond container lifetime |
| `.dockerignore` | Excludes unnecessary or sensitive build-context files |

### Most Important Lessons

**1. Containers have their own localhost.**

A container's `localhost` refers to itself.

**2. Compose service names work as hostnames.**

FastAPI reaches PostgreSQL through `db:5432`.

**3. Container startup does not mean application readiness.**

Health checks help ensure PostgreSQL is ready before FastAPI starts.

**4. Containers and persistent data have different lifecycles.**

Removing a container does not necessarily remove its named volume.

**5. Configuration should be separated from code.**

The same FastAPI application can run locally, in Docker, and on AWS using different environment variables.

---

## 18. Learning Methodology

We will continue using the same structured learning process:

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

The objective is not just to make Docker work.

We want to understand:

- Why each Docker instruction exists.
- How containers communicate.
- How environment variables are passed.
- How Docker Compose orchestrates services.
- How persistent storage works.
- How to diagnose container startup and networking problems.

**Day 2 established the containerized application foundation. Day 3 will move the application to AWS EC2 and introduce Nginx as a reverse proxy.**

---

*End of Day 2 Documentation*