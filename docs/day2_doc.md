# TaskFlow — Milestone 2: Dockerizing the Full-Stack Application

**Project:** Automated Application Deployment with Docker & GitHub Actions  
**Milestone:** 2 — Full-Stack Containerization  
**Status:** React frontend, FastAPI backend, and PostgreSQL containers running successfully  
**Local application URL:** `http://localhost:8080`

---

# 1. Milestone Overview

## What did we accomplish?

Initially, our application consisted of a FastAPI backend connected to PostgreSQL, with a basic frontend.

We have now upgraded the frontend to React and containerized the entire application using Docker.

The application consists of three services:

| Container | Technology | Responsibility |
|---|---|---|
| `frontend` | React + Nginx | Builds and serves the frontend, forwards API requests |
| `app` | FastAPI | Handles application logic and API requests |
| `db` | PostgreSQL 16 | Stores application data |

All three services are managed through Docker Compose.

The browser communicates with only one publicly published service: the frontend container.

The frontend's Nginx server forwards API requests to FastAPI. FastAPI communicates with PostgreSQL through the internal Docker network.

**Why is this architecture useful?**

- Each component has its own container.
- Each service has a clearly defined responsibility.
- Containers communicate through Docker networking.
- Database credentials are provided through environment variables.
- Database records survive container recreation through persistent storage.
- Only the frontend publishes a host port.
- The architecture resembles how a containerized application can be deployed in production.

## What we deliberately did not implement

This milestone focuses on containerization and local orchestration.

We have not yet implemented:

- AWS EC2 deployment.
- GitHub Actions CI/CD.
- Docker Hub image publishing.
- Trivy vulnerability scanning.
- Automated production deployment.
- Production HTTPS configuration.

Those belong to later milestones.

---

# 2. Understanding the Architecture

## 2.1 Before containerization

Previously, the application worked approximately like this:

```text
                 Browser
                    |
                    |
                    v
              React / HTML
                    |
                    |
                    v
             FastAPI Backend
               localhost:8000
                    |
                    |
                    v
              PostgreSQL
               localhost:5432
```

The frontend communicated with the backend, and the backend communicated with PostgreSQL.

The problem was that the application depended on services running directly on the development machine.

## 2.2 After Docker Compose

Our current architecture:

```text
                         USER
                           |
                           v
                       Browser
                           |
                           |
                           v
                  http://localhost:8080
                           |
                           v
        +--------------------------------------+
        |           Docker Network             |
        |                                      |
        |   +------------------------------+   |
        |   |       FRONTEND CONTAINER     |   |
        |   |                              |   |
        |   |       React Application      |   |
        |   |              |               |   |
        |   |              v               |   |
        |   |          Nginx :80           |   |
        |   |                              |   |
        |   |    /       -> React files    |   |
        |   |    /tasks  -> FastAPI        |   |
        |   |    /health -> FastAPI        |   |
        |   |    /docs   -> FastAPI        |   |
        |   +--------------+---------------+   |
        |                  |                   |
        |                  v                   |
        |   +------------------------------+   |
        |   |       BACKEND CONTAINER      |   |
        |   |                              |   |
        |   |          FastAPI             |   |
        |   |           :8000              |   |
        |   +--------------+---------------+   |
        |                  |                   |
        |                  v                   |
        |   +------------------------------+   |
        |   |       DATABASE CONTAINER     |   |
        |   |                              |   |
        |   |         PostgreSQL           |   |
        |   |           :5432              |   |
        |   |                              |   |
        |   |       Persistent Volume      |   |
        |   |            pgdata            |   |
        |   +------------------------------+   |
        |                                      |
        +--------------------------------------+
```

### How does a request travel?

Suppose a user creates a task.

1. The browser loads the React application from `localhost:8080`.
2. The user submits the task form.
3. React sends a request to `/tasks`.
4. The request reaches Nginx inside the frontend container.
5. Nginx forwards the request to `app:8000`.
6. FastAPI processes the request.
7. FastAPI connects to PostgreSQL using `db:5432`.
8. PostgreSQL stores the task.
9. FastAPI returns the response.
10. Nginx passes the response back to the browser.

The browser does not need to know the internal address of FastAPI or PostgreSQL.

This is an important architectural principle: **the frontend is the entry point, the backend handles application logic, and the database stores data.**

---

# 3. An Important Docker Networking Concept: localhost

One of the most important things to understand when working with Docker is that every container has its own network environment.

Inside a container:

```text
localhost = that particular container
```

It does not automatically refer to another container or the host computer.

For example:

| Where the request originates | Meaning of `localhost:8000` |
|---|---|
| Your Windows computer | Port 8000 on your computer |
| Frontend container | Port 8000 inside the frontend container |
| Backend container | Port 8000 inside the backend container |
| Database container | Port 8000 inside the database container |

So how does the backend reach PostgreSQL?

Docker Compose creates an internal network and provides DNS-based service discovery.

Our services are named:

```yaml
services:
  db:
  app:
  frontend:
```

Therefore:

- `db` resolves to the PostgreSQL container.
- `app` resolves to the FastAPI container.
- `frontend` resolves to the frontend container.

The backend connects to PostgreSQL using:

```text
db:5432
```

The frontend's Nginx connects to FastAPI using:

```text
app:8000
```

This is why the service names matter.

**Remember:** Inside Docker Compose, use service names to communicate between containers, not `localhost`.

---

# 4. Backend Dockerfile

Our backend Dockerfile packages the FastAPI application and its Python dependencies.

Example:

```dockerfile
FROM python:3.12-slim

WORKDIR /app

COPY requirements.txt .

RUN pip install --no-cache-dir -r requirements.txt

COPY main.py database.py ./

EXPOSE 8000

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
```

## Understanding each instruction

### `FROM python:3.12-slim`

Specifies the base image.

We need Python to execute FastAPI.

The `slim` variant is smaller than the full Python image because it contains fewer additional operating-system packages.

Why does image size matter?

- Smaller images are faster to transfer.
- They generally require less storage.
- They can reduce deployment time.
- They may contain fewer unnecessary packages.

### `WORKDIR /app`

Sets the working directory inside the container.

All subsequent relative paths are interpreted from `/app`.

Without it, Docker uses its default working directory.

### `COPY requirements.txt .`

Copies the dependency file into the container.

Why copy this file before the application code?

Docker uses layers when building images.

If the dependencies have not changed, Docker can reuse the previous dependency-installation layer instead of installing everything again.

This is called **Docker layer caching**.

### `RUN pip install --no-cache-dir -r requirements.txt`

Installs Python dependencies.

`--no-cache-dir` prevents pip from keeping its download cache in the final image.

This helps reduce unnecessary image contents.

### `COPY main.py database.py ./`

Copies our application files into `/app`.

Because our Compose build context is `./backend`, these files are available at the root of the container's working directory.

### `EXPOSE 8000`

Documents the port used by the application.

Important: `EXPOSE` does not publish the port to the host. Host port publishing is configured separately in Docker Compose.

### `CMD`

```dockerfile
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
```

Starts the FastAPI application.

- `uvicorn` starts the ASGI server.
- `main:app` means the `app` object inside `main.py`.
- `--host 0.0.0.0` allows the server to listen on the container's network interfaces.
- `--port 8000` selects the application port.

Why not `127.0.0.1`?

Because that would make Uvicorn listen only on the container's loopback interface. Other containers would not be able to reach it through the Docker network.

### Why is the backend Dockerfile single-stage?

The backend does not currently need a separate compilation stage.

A simple Python image can install the dependencies and run the application.

A multi-stage build would add complexity without providing much benefit for our current backend.

## Important: Build context and CMD must match

Our Compose configuration uses:

```yaml
build:
  context: ./backend
  dockerfile: Dockerfile
```

Therefore, Docker sees the contents of `backend/` as the build context.

With the example `COPY` instructions, the container receives:

```text
/app/
├── main.py
└── database.py
```

That is why the startup command is:

```text
uvicorn main:app
```

If the build context were the repository root and the files were copied under `/app/backend/`, the module path would need to change.

Always keep these three things consistent:

1. Build context.
2. Dockerfile COPY paths.
3. Uvicorn module path.

---

# 5. Frontend Dockerfile — Multi-Stage Build

This is an important part of the project because our frontend is now a React application built using Vite.

Our frontend Dockerfile:

```dockerfile
FROM node:22-alpine

WORKDIR /app

COPY package*.json ./

RUN npm ci

COPY . .

RUN npm run build

FROM nginx:alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf

COPY --from=0 /app/dist /usr/share/nginx/html

EXPOSE 80
```

Let's understand it carefully.

## 5.1 Why does the frontend need Node.js?

React applications are generally developed using JavaScript modules, packages, and development tools.

Our source code is not necessarily ready to be served directly by a production web server.

Vite processes the application and generates optimized static files.

The command:

```bash
npm run build
```

typically creates:

```text
dist/
├── index.html
└── assets/
    ├── index-xxxx.js
    └── index-xxxx.css
```

These are the files that the browser actually downloads.

Node.js and npm are needed to build the application.

However, we do not need Node.js to serve the resulting static files.

Nginx can serve them.

That leads to multi-stage builds.

## 5.2 Why are there two `FROM` instructions?

```dockerfile
FROM node:22-alpine
```

This is the build stage.

It provides:

- Node.js.
- npm.
- Dependencies.
- React source code.
- Vite build tools.

Its responsibility is to generate the production frontend files.

Then:

```dockerfile
FROM nginx:alpine
```

This starts a completely new image stage.

It provides a lightweight Nginx server that serves the generated files.

Its responsibility is to run the frontend.

### Why not run Node.js in production?

We could use Node.js as the runtime, but it would mean keeping unnecessary tools and files in the final image.

We only need the static `dist/` directory and a web server.

Multi-stage builds let us leave the build environment behind.

<text>Build stage</text>

```text
node:22-alpine
      |
      v
npm ci
      |
      v
React source code
      |
      v
npm run build
      |
      v
/app/dist
```

<text>Final runtime stage</text>

```text
nginx:alpine
      |
      v
Copy /app/dist
      |
      v
/usr/share/nginx/html
      |
      v
Serve frontend
```

The final image does not need to contain the Node.js build environment.

This generally produces a smaller and simpler runtime image.

## 5.3 What is `npm ci`?

```dockerfile
RUN npm ci
```

This installs the JavaScript dependencies defined by the project's lock file.

There are two commands worth understanding:

| `npm install` | `npm ci` |
|---|---|
| Commonly used during development | Designed for clean, repeatable installs |
| Can update the lock file | Does not update the lock file |
| Resolves dependency versions | Uses the versions recorded in the lock file |
| Can tolerate some lock-file differences | Fails if the lock file is missing or inconsistent |

Why is `npm ci` useful in Docker and CI/CD?

Imagine that you build the frontend today and another engineer builds it next week.

You want both builds to install the same dependency versions.

The `package-lock.json` file records the resolved dependency tree.

`npm ci` installs according to that lock file.

This makes builds more predictable and repeatable.

**Important:** `npm ci` requires a valid `package-lock.json`. That is why we copy the package files first.

## 5.4 Why do we copy package files before the source code?

```dockerfile
COPY package*.json ./

RUN npm ci

COPY . .
```

This is an example of Docker layer caching.

Imagine you change only `src/App.jsx`.

The dependency files have not changed, so Docker can reuse the layer where `npm ci` ran.

It only needs to copy the changed source files and run the build again.

If we copied everything before installing dependencies, normal source-code changes could invalidate the dependency layer unnecessarily.

The order is intentional.

## 5.5 What does `COPY . .` do?

```dockerfile
COPY . .
```

Copies the frontend project files into the working directory inside the build stage.

This includes the React source code, Vite configuration, and other files required by the build.

The `.dockerignore` file should prevent unnecessary content, such as local `node_modules/`, `.env` files, and old `dist/` output, from entering the build context.

## 5.6 What does `npm run build` do?

```dockerfile
RUN npm run build
```

Runs the build script defined in `package.json`.

For a typical Vite project, this runs:

```bash
vite build
```

The output is generated in:

```text
/app/dist
```

That is the directory we copy into the final Nginx image.

## 5.7 Why `COPY --from=0`?

```dockerfile
COPY --from=0 /app/dist /usr/share/nginx/html
```

This is one of the most important multi-stage Docker instructions.

`--from=0` means:

> Copy files from the first build stage.

The first `FROM` instruction creates stage index `0`.

The second `FROM` instruction creates stage index `1`.

So Docker copies the generated frontend files from the first stage into the second stage.

The source:

```text
/app/dist
```

The destination:

```text
/usr/share/nginx/html
```

Nginx uses `/usr/share/nginx/html` as its default static-file directory.

## 5.8 Why is there no `AS run`?

You may have seen Dockerfiles such as:

```dockerfile
FROM node:22-alpine AS builder
```

The `AS builder` part gives the build stage a name.

Our Dockerfile does not name its first stage, so Docker automatically numbers it.

That is why this works:

```dockerfile
COPY --from=0 ...
```

We could instead write:

```dockerfile
FROM node:22-alpine AS builder

# Build instructions...

FROM nginx:alpine AS runtime

COPY --from=builder /app/dist /usr/share/nginx/html
```

Both approaches work.

The names `builder` and `runtime` are labels used to refer to stages. They are not special mandatory keywords.

Why is there no `AS run` in the original Dockerfile?

Because the final stage does not need to be referenced by a later stage. It is automatically the final image produced by the Docker build.

Naming it `runtime` is optional.

**Recommended style:** Naming the builder stage makes the Dockerfile easier to understand, especially when projects grow.

## 5.9 What does `EXPOSE 80` mean?

```dockerfile
EXPOSE 80
```

Documents that Nginx listens on port 80 inside the container.

It does not publish port 80 on the host.

This is done through Compose:

```yaml
ports:
  - "8080:80"
```

---

# 6. VITE_API_URL — Understanding the Frontend API Address

Inside our frontend JavaScript:

```javascript
const API_URL = import.meta.env.VITE_API_URL || "";
```

This line is important because it allows the same frontend code to work with different API deployment environments.

## 6.1 What is `import.meta.env`?

Vite provides environment variables through:

```javascript
import.meta.env
```

Vite exposes variables beginning with:

```text
VITE_
```

For example:

```text
VITE_API_URL
```

Vite replaces these values in the frontend bundle during the build process.

This means they are not automatically read from the container environment every time a user opens the website.

They are generally **build-time configuration**.

## 6.2 What does `|| ""` mean?

Consider:

```javascript
const API_URL = import.meta.env.VITE_API_URL || "";
```

This means:

- If `VITE_API_URL` contains a value, use that value.
- If it is undefined or empty, use an empty string.

For example:

| VITE_API_URL | Result |
|---|---|
| `https://api.example.com` | `https://api.example.com` |
| `http://localhost:8000` | `http://localhost:8000` |
| Empty | `""` |
| Undefined | `""` |

## 6.3 Why do we want an empty value?

Because we are using Nginx as a reverse proxy.

When the frontend makes this request:

```javascript
fetch(`${API_URL}/tasks`)
```

If `API_URL` is empty, the request becomes:

```javascript
fetch("/tasks")
```

This is a relative URL.

The browser sends the request to the same origin from which it loaded the frontend.

For our local application:

```text
http://localhost:8080/
```

The API request becomes:

```text
http://localhost:8080/tasks
```

Nginx receives that request and forwards it to:

```text
http://app:8000/tasks
```

The browser does not need to know that `app:8000` exists.

## 6.4 Why not hardcode `127.0.0.1:8000`?

Consider this old frontend configuration:

```javascript
const API_URL = "http://127.0.0.1:8000";
```

When a visitor opens the website from their own computer, the browser interprets `127.0.0.1` as the visitor's own machine.

It does not mean the EC2 server or the Docker backend.

That is why hardcoding localhost is unsuitable for a deployed frontend.

Using relative API URLs avoids that problem when Nginx routes the API requests.

## 6.5 Do we need to add ARG to the Dockerfile?

The Dockerfile we currently have does not include an `ARG` instruction.

That is fine if we always want to use relative API paths.

The line:

```javascript
const API_URL = import.meta.env.VITE_API_URL || "";
```

will fall back to an empty string if no Vite variable is supplied.

However, if we want to make the API URL configurable during the Docker build, we can add:

```dockerfile
FROM node:22-alpine

WORKDIR /app

COPY package*.json ./

RUN npm ci

COPY . .

ARG VITE_API_URL=""

ENV VITE_API_URL=$VITE_API_URL

RUN npm run build

FROM nginx:alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf

COPY --from=0 /app/dist /usr/share/nginx/html

EXPOSE 80
```

What do these instructions mean?

**ARG**

```dockerfile
ARG VITE_API_URL=""
```

Defines a build argument.

It can be supplied when building the image.

**ENV**

```dockerfile
ENV VITE_API_URL=$VITE_API_URL
```

Makes the value available as an environment variable in the build stage.

Vite reads it when `npm run build` runs.

**Why is the default empty?**

Because our architecture uses relative paths and Nginx reverse proxying.

We do not need to configure a separate public API URL.

In Compose, we can explicitly pass:

```yaml
frontend:
  build:
    context: ./frontend
    args:
      VITE_API_URL: ""
```

If we omit the argument and the Dockerfile defines an empty default, the result is still the same.

**Important:** Vite configuration is baked into the built JavaScript. Changing a container environment variable after the image has been built does not automatically change the already-generated frontend bundle.

If we later use a different API domain, we must rebuild with the appropriate build argument, or implement a separate runtime configuration mechanism.

For our current project, an empty value and relative API paths are the simplest approach.

---

# 7. Nginx Configuration — Serving React and Forwarding API Requests

Our frontend container uses Nginx.

Nginx has two responsibilities:

1. Serve the built React application.
2. Forward API requests to FastAPI.

Our configuration:

```nginx
server {
    listen 80;

    location / {
        root /usr/share/nginx/html;
        index index.html;
        try_files $uri $uri/ /index.html;
    }

    location /tasks {
        proxy_pass http://app:8000/tasks;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }

    location /health {
        proxy_pass http://app:8000/health;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }

    location /docs {
        proxy_pass http://app:8000/docs;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }

    location /openapi.json {
        proxy_pass http://app:8000/openapi.json;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

## 7.1 What is a reverse proxy?

A reverse proxy receives requests from clients and forwards them to another server.

In our case:

```text
Browser
   |
   v
Nginx
   |
   v
FastAPI
```

The browser sends requests to Nginx.

Nginx decides whether to serve a static file or forward the request to FastAPI.

The browser does not directly communicate with the backend container.

## 7.2 Understanding `server`

```nginx
server {
    listen 80;
}
```

Defines an Nginx server block.

`listen 80` means Nginx listens on port 80 inside the frontend container.

Docker Compose maps the host port 8080 to this port.

## 7.3 Understanding `location /`

```nginx
location / {
    root /usr/share/nginx/html;
    index index.html;
    try_files $uri $uri/ /index.html;
}
```

This block handles requests for the frontend.

**root**

```nginx
root /usr/share/nginx/html;
```

Tells Nginx where the frontend files are stored.

Remember, our Dockerfile copied:

```text
/app/dist
```

to:

```text
/usr/share/nginx/html
```

**index**

```nginx
index index.html;
```

Specifies the default file served when a directory is requested.

**try_files**

```nginx
try_files $uri $uri/ /index.html;
```

This is particularly useful for React applications that use client-side routing.

Imagine the browser requests:

```text
http://localhost:8080/dashboard
```

Nginx checks whether the requested file or directory exists.

If it does not exist, Nginx serves `index.html`.

React then interprets the `/dashboard` route.

Without this fallback, refreshing a React route could return a 404 even though the route works when navigating inside the application.

## 7.4 Understanding `location /tasks`

```nginx
location /tasks {
    proxy_pass http://app:8000/tasks;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
}
```

This block handles API requests.

**proxy_pass**

```nginx
proxy_pass http://app:8000/tasks;
```

Forwards the request to the backend service.

Notice:

```text
app:8000
```

`app` is the Compose service name.

Docker's internal DNS resolves that name to the backend container.

The backend does not need to publish port 8000 to the host for this communication to work.

**proxy_set_header Host $host**

Preserves the original request's Host header.

**proxy_set_header X-Real-IP $remote_addr**

Passes the originating client's IP address to the backend.

Without this, the backend may see the proxy as the immediate source of the connection.

The `/health`, `/docs`, and `/openapi.json` blocks perform the same general forwarding role.

### A simpler proxy_pass pattern to consider

For our API paths, we can also use:

```nginx
location /tasks {
    proxy_pass http://app:8000;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
}
```

Without a URI suffix on `proxy_pass`, Nginx passes the original request URI through.

For example:

```text
/tasks/5
```

is forwarded as:

```text
http://app:8000/tasks/5
```

This avoids accidental path-rewriting confusion.

Use one consistent configuration style and test the actual routes after changing it.

## 7.5 Why are `/docs` and `/openapi.json` included?

FastAPI provides automatic API documentation.

The Swagger UI is available at:

```text
/docs
```

It retrieves the API schema from:

```text
/openapi.json
```

If these routes are proxied through Nginx, the documentation remains available through the same frontend origin.

For example:

```text
http://localhost:8080/docs
```

The browser does not need to access port 8000 directly.

## 7.6 Why does frontend depend on backend health?

Our frontend Compose configuration contains:

```yaml
depends_on:
  app:
    condition: service_healthy
```

The frontend's Nginx configuration references:

```text
app:8000
```

If Nginx tries to resolve an unavailable upstream service during startup, it may fail to load its configuration.

Waiting for the backend health check reduces this startup problem.

For this simple Compose deployment, we use a health dependency so the backend is ready before the frontend starts.

Note that `depends_on` controls startup ordering. It is not a complete runtime recovery mechanism if a service becomes unhealthy later.

---

# 8. Docker Compose — Managing All Three Containers

Docker Compose lets us define the application's services in one YAML file.

Instead of manually creating three containers and connecting them, we describe the architecture once.

Our Compose configuration:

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

    environment:
      DATABASE_URL: postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@db:5432/${POSTGRES_DB}

    depends_on:
      db:
        condition: service_healthy

    healthcheck:
      test: ["CMD-SHELL", "python -c \"import urllib.request; urllib.request.urlopen('http://localhost:8000/health')\""]
      interval: 5s
      timeout: 3s
      retries: 10

  frontend:
    build:
      context: ./frontend
      dockerfile: Dockerfile
      args:
        VITE_API_URL: ""

    ports:
      - "8080:80"

    depends_on:
      app:
        condition: service_healthy

volumes:
  pgdata:
```

The `args` section is optional if the Dockerfile uses the empty default for `VITE_API_URL`. Include it if we want the build argument explicitly documented.

## 8.1 Understanding the `services` section

```yaml
services:
```

Defines the containers that make up our application.

We define three services:

- `db`
- `app`
- `frontend`

Compose creates the containers and a default network for these services.

## 8.2 Database service

```yaml
db:
  image: postgres:16-alpine
```

We use the official PostgreSQL image rather than writing a database Dockerfile ourselves.

Why?

PostgreSQL is already packaged and maintained as a container image.

We configure it through environment variables.

```yaml
environment:
  POSTGRES_USER: ${POSTGRES_USER}
  POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
  POSTGRES_DB: ${POSTGRES_DB}
```

These values come from the project's `.env` file.

This avoids placing credentials directly in the Compose file.

## 8.3 Database health check

```yaml
healthcheck:
  test: ["CMD-SHELL", "pg_isready -U ${POSTGRES_USER} -d ${POSTGRES_DB}"]
  interval: 3s
  timeout: 3s
  retries: 10
```

A container can be running without the service inside it being ready.

For example, PostgreSQL may need a few seconds to initialize.

`pg_isready` checks whether PostgreSQL is accepting connections.

The configuration means:

- Run the check every 3 seconds.
- Allow 3 seconds for the check.
- Retry up to 10 times before marking it unhealthy.

This helps Compose determine whether the database is ready.

## 8.4 Backend service

```yaml
app:
  build:
    context: ./backend
    dockerfile: Dockerfile
```

Compose builds the backend image from our Dockerfile.

**context**

Defines the directory Docker can access during the build.

Here, the context is the backend directory.

**dockerfile**

Specifies which Dockerfile to use.

Next:

```yaml
environment:
  DATABASE_URL: postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@db:5432/${POSTGRES_DB}
```

This supplies the database connection string to FastAPI.

Notice the hostname:

```text
db
```

This is the database service name.

It is not `localhost`.

This allows the backend container to connect to PostgreSQL through Docker networking.

## 8.5 Why does the backend depend on database health?

```yaml
depends_on:
  db:
    condition: service_healthy
```

This tells Compose to wait for the database health check to pass before starting the backend.

The difference is:

```text
depends_on: db
```

means the dependency should be started first.

Whereas:

```text
condition: service_healthy
```

means Compose waits for the dependency's health check to report healthy before starting the dependent service.

## 8.6 Backend health check

```yaml
healthcheck:
  test: ["CMD-SHELL", "python -c \"import urllib.request; urllib.request.urlopen('http://localhost:8000/health')\""]
  interval: 5s
  timeout: 3s
  retries: 10
```

This executes Python inside the backend container.

It requests:

```text
http://localhost:8000/health
```

Why is localhost correct here?

Because this health check runs inside the backend container and checks the backend itself.

If the request succeeds, the command exits successfully.

If it fails, Docker records a failed health check.

**Important distinction:** This verifies that the `/health` endpoint responds. It does not automatically prove PostgreSQL is reachable. Our current health endpoint must actually check the database if we want the health check to represent database readiness as well.

## 8.7 Frontend service

```yaml
frontend:
  build:
    context: ./frontend
    dockerfile: Dockerfile
```

This tells Compose to build the React frontend image.

The frontend Dockerfile has two stages:

1. Node builds the React application.
2. Nginx serves the generated static files.

## 8.8 Port mapping

```yaml
ports:
  - "8080:80"
```

This maps:

```text
Host port 8080 → Container port 80
```

When we open:

```text
http://localhost:8080
```

Docker forwards the request to port 80 inside the frontend container.

Why does the frontend publish a port while the other services do not?

Because the frontend is our single entry point.

The backend and database only need to communicate internally.

| Service | Container port | Host port published? |
|---|---:|---|
| Frontend | 80 | 8080 |
| FastAPI | 8000 | No |
| PostgreSQL | 5432 | No |

This is a better security posture than exposing every service to the host network.

---

# 9. Persistent Storage — Why We Need a Named Volume

Our database configuration contains:

```yaml
volumes:
  - pgdata:/var/lib/postgresql/data
```

And at the bottom of Compose:

```yaml
volumes:
  pgdata:
```

Why do we need this?

Containers are designed to be replaceable.

If a PostgreSQL container is removed and recreated without persistent storage, its database files may be lost.

A Docker volume stores the data separately from the container lifecycle.

## Understanding the mount

```text
pgdata
  |
  v
/var/lib/postgresql/data
  |
  v
PostgreSQL database files
```

The named volume is managed by Docker.

When PostgreSQL writes its data, the data is stored in the mounted volume.

If the container is recreated, Docker attaches the same named volume again.

## Difference between container and volume

| Container | Volume |
|---|---|
| Runs PostgreSQL | Stores PostgreSQL data |
| Can be removed and recreated | Can survive container removal |
| Has a temporary writable layer | Provides persistent storage |

## Persistence test

We performed this test:

```bash
docker compose down
```

This removes the containers and network created by Compose but normally keeps named volumes.

Then:

```bash
docker compose up -d
```

Compose recreates the services and attaches the existing volume.

The existing database records remain available.

## Destructive volume test

The following command is different:

```bash
docker compose down -v
```

The `-v` option also removes Compose-managed named volumes.

This destroys the database data stored in `pgdata`.

Only perform this test if you are comfortable losing the local database contents or have a backup.

It is not required to operate the application.

---

# 10. Environment Variables and Secret Management

We do not want passwords hardcoded in the source code or Compose configuration.

Instead, we use a `.env` file.

## 10.1 `.env`

Example:

```env
POSTGRES_USER=postgres
POSTGRES_PASSWORD=your_local_password
POSTGRES_DB=taskdb
```

Docker Compose automatically reads a `.env` file from the project directory for variable substitution.

For example:

```yaml
POSTGRES_USER: ${POSTGRES_USER}
```

Compose substitutes the value from `.env`.

## 10.2 `.env.example`

This file is safe to commit because it contains placeholders rather than real credentials.

```env
POSTGRES_USER=postgres
POSTGRES_PASSWORD=CHANGEME
POSTGRES_DB=taskdb
```

It tells another developer which variables they need to configure.

## 10.3 `.gitignore`

The actual `.env` file should not be committed.

Example:

```gitignore
.env
.env.*
!.env.example

myenv/
venv/
.venv/
env/

node_modules/
dist/

__pycache__/
*.pyc
.pytest_cache/
```

## 10.4 `.dockerignore`

Docker sends the build context to the Docker builder.

We should exclude files that are unnecessary for building the image.

For the frontend:

```dockerignore
node_modules/
dist/
.env
.env.*
.git/
```

For the backend:

```dockerignore
__pycache__/
*.pyc
.pytest_cache/
.env
.env.*
.git/
```

Why exclude `node_modules/`?

Because our Dockerfile installs dependencies inside the image using:

```bash
npm ci
```

There is no reason to copy the developer's local dependency directory into the image.

Why exclude `dist/`?

Because `npm run build` creates the correct production output inside the Docker build.

We do not want an old local build copied into the image accidentally.

## 10.5 Important password caveat

The Compose `.env` file uses variable interpolation.

Special characters can also require attention when credentials are embedded in a database URL.

For example, characters such as `@`, `:`, `/`, `#`, and `?` may need URL encoding when they appear in a connection-string username or password.

For this learning project, use a strong password that is straightforward to represent safely, or encode the credentials correctly when constructing the URL.

Never reuse a real production password in documentation or Git.

---

# 11. Container Startup Order

Our Compose file uses health checks and dependency conditions.

The intended startup sequence is:

```text
       PostgreSQL starts
               |
               v
      PostgreSQL initializes
               |
               v
       pg_isready succeeds
               |
               v
        Database healthy
               |
               v
         FastAPI starts
               |
               v
        /health responds
               |
               v
        Backend healthy
               |
               v
        Frontend starts
               |
               v
          Nginx serves
               |
               v
       Application available
```

Why is this useful?

Starting a container does not necessarily mean the application inside it is ready.

For example, FastAPI may start before PostgreSQL has completed initialization.

Without a readiness check, FastAPI could attempt a database connection too early and fail.

Health checks and dependency conditions help prevent these startup-order problems.

Remember:

- `depends_on` with `service_healthy` controls initial startup order.
- It does not automatically restart or repair every unhealthy service.
- Application-level retry and recovery behavior may still be needed for more robust systems.

---

# 12. Why Did We Choose Three Containers?

Each service has a separate responsibility.

## Frontend container

Contains:

- Nginx.
- Built React static files.

Responsibilities:

- Serve the website.
- Forward API requests to FastAPI.

## Backend container

Contains:

- Python.
- FastAPI.
- Psycopg.
- Application code.

Responsibilities:

- Process API requests.
- Validate input.
- Execute application logic.
- Read and write database records.

## Database container

Contains:

- PostgreSQL.

Responsibilities:

- Store application data.
- Maintain database records.

This separation makes it easier to:

- Update one component independently.
- Inspect service logs separately.
- Rebuild only the frontend or backend.
- Understand container networking.
- Configure resource usage.
- Deploy the application consistently.

The objective is not to create unnecessary complexity. We are using separate containers because the application has three distinct runtime responsibilities and because understanding this deployment model is useful DevOps experience.

---

# 13. Running and Verifying the Application

The main command:

```bash
docker compose up -d --build
```

What does it do?

- `docker compose` reads the Compose configuration.
- `up` creates and starts the services.
- `-d` runs them in the background.
- `--build` builds or rebuilds images before starting the services.

Why use `--build`?

Because changing a Dockerfile or application source code does not automatically rebuild the existing image.

For example, after changing React code:

```bash
docker compose up -d --build frontend
```

This rebuilds and starts the frontend service.

## Check service status

```bash
docker compose ps
```

Shows the Compose services and their state.

## Check all containers

```bash
docker ps
```

Shows currently running Docker containers.

## Inspect backend logs

```bash
docker compose logs -f app
```

## Inspect frontend logs

```bash
docker compose logs -f frontend
```

## Inspect database logs

```bash
docker compose logs -f db
```

The `-f` option follows the logs as new messages are produced.

## Stop the application

```bash
docker compose down
```

This removes the containers and Compose network while retaining the named database volume.

## Rebuild only the frontend

```bash
docker compose up -d --build frontend
```

## Rebuild only the backend

```bash
docker compose up -d --build app
```

## Enter the PostgreSQL container

```bash
docker exec -it <db-container-name> psql -U postgres -d taskdb
```

This opens the PostgreSQL command-line interface inside the database container.

---

# 14. Our Actual Verification Results

The following output was obtained from the local Docker environment:

```text
CONTAINER ID   IMAGE
215bead72f82   ...-frontend
d5f5aa580c69   ...-app
13bf1a0c3550   postgres:16-alpine

STATUS
frontend   Up
app        Up (healthy)
db         Up (healthy)

PORTS
frontend   0.0.0.0:8080 -> 80/tcp
app        8000/tcp
db         5432/tcp
```

There is also a separate `kind` Kubernetes control-plane container running from earlier work. It is not part of this Docker Compose application.

## What does the port output tell us?

**Frontend**

```text
0.0.0.0:8080 -> 80/tcp
```
![Accessing the backend directly when container running](./image/browser_check_docker.png)
![Website access from local maching](./image/website_fron_frontend_container.png)
The host publishes port 8080 and forwards it to port 80 inside the frontend container.

**Backend**

```text
8000/tcp
```

The container exposes its internal application port, but there is no host port mapping.

**Database**

```text
5432/tcp
```

PostgreSQL is available on its internal container port, but no host port is published.

This confirms that the frontend is the only host-accessible entry point through the Compose port configuration.

## Browser verification

Open:

```text
http://localhost:8080/
```

Expected result:

The React TaskFlow website loads successfully.

## Route verification

| URL | Expected result |
|---|---|
| `http://localhost:8080/` | React frontend |
| `http://localhost:8080/tasks` | FastAPI tasks endpoint through Nginx |
| `http://localhost:8080/health` | FastAPI health endpoint through Nginx |
| `http://localhost:8080/docs` | FastAPI Swagger documentation |
| `http://localhost:8080/openapi.json` | FastAPI OpenAPI schema |

The frontend is reachable through its Docker container, and the API routes are handled by Nginx.

---

# 15. Bug We Found and Fixed

We previously had two `depends_on` keys in the same service:

```yaml
depends_on:
  - db

depends_on:
  db:
    condition: service_healthy
```

This is incorrect YAML structure because the same key is duplicated.

The correct configuration is:

```yaml
depends_on:
  db:
    condition: service_healthy
```

The lesson:

When replacing a simpler configuration with a more specific configuration, replace the old block. Do not stack duplicate keys.

---

# 16. Important Technical Items to Review Before the Next Milestone

The application is running, but running successfully does not mean every production-readiness task is complete.

These items should be reviewed:

| Item | Reason | Priority |
|---|---|---|
| Confirm backend Dockerfile and Compose build context | Ensure the Uvicorn module path matches the copied files | Medium |
| Review database connection handling | Avoid connection leaks when exceptions occur | High |
| Create automated tests | Needed for reliable CI | High |
| Review wildcard CORS configuration | Same-origin requests through Nginx do not require CORS | Medium |
| Check frontend API URL | Remove hardcoded localhost addresses | High |
| Review health endpoint | Confirm whether it checks the database or only FastAPI | Medium |
| Review runtime dependencies | Avoid including development-only packages unnecessarily | Low |
| Verify `.env` is not committed | Protect credentials | High |

## CORS clarification

Our frontend is served from:

```text
http://localhost:8080
```

The frontend sends requests to:

```text
http://localhost:8080/tasks
```

These are same-origin requests.

Nginx then forwards the API request internally to FastAPI.

The browser does not see that internal connection as a separate origin.

Therefore, CORS is not required for this browser-to-Nginx communication.

We can remove the unnecessary wildcard CORS middleware after confirming that the application no longer needs separate cross-origin development access.

---

# 17. Important Docker Commands Cheat Sheet

| Purpose | Command |
|---|---|
| Build and start all services | `docker compose up -d --build` |
| Start without rebuilding | `docker compose up -d` |
| Check Compose services | `docker compose ps` |
| Check running containers | `docker ps` |
| View all service logs | `docker compose logs` |
| Follow backend logs | `docker compose logs -f app` |
| Follow frontend logs | `docker compose logs -f frontend` |
| Follow database logs | `docker compose logs -f db` |
| Stop Compose application | `docker compose down` |
| Stop and remove volumes | `docker compose down -v` |
| Rebuild frontend | `docker compose up -d --build frontend` |
| Rebuild backend | `docker compose up -d --build app` |
| List Docker images | `docker images` |
| List Docker volumes | `docker volume ls` |
| Inspect Docker networks | `docker network ls` |

**Warning:** `docker compose down -v` deletes the Compose-managed database volume. Do not run it casually.

---

# 18. Milestone Completion Checklist

| Task | Status |
|---|---|
| Backend Dockerfile builds | Complete |
| Frontend Dockerfile builds | Complete |
| Frontend multi-stage build works | Complete |
| React website loads through Nginx | Complete |
| PostgreSQL container runs | Complete |
| FastAPI container runs | Complete |
| Frontend container runs | Complete |
| Docker Compose manages all services | Complete |
| Backend communicates with PostgreSQL | Verified |
| Frontend Nginx forwards API requests | Verified |
| Health checks configured | Complete |
| Startup dependency conditions configured | Complete |
| Named volume configured | Complete |
| Database persistence across `down` and `up` | Verified |
| `.env` and `.env.example` configured | Complete |
| Only frontend publishes a host port | Verified |
| Destructive `down -v` test | Not performed; optional |
| Backend connection handling review | Pending |
| Automated Pytest suite | Pending |

---

# 19. What We Learned

| Concept | What it means |
|---|---|
| Dockerfile | Instructions for building an image |
| Docker image | Packaged application and dependencies |
| Container | Running instance of an image |
| Multi-stage build | Uses separate stages for building and running |
| `npm ci` | Repeatable dependency installation using the lock file |
| Docker layer caching | Reuses unchanged build layers |
| Docker Compose | Defines and manages multiple services |
| Build context | Files Docker can access during a build |
| Port mapping | Connects host ports to container ports |
| Docker networking | Allows containers to communicate |
| Service discovery | Uses service names such as `app` and `db` |
| Environment variables | Separates configuration from source code |
| Health checks | Check whether a service is ready or responding |
| `depends_on` | Defines service startup dependencies |
| Named volumes | Preserve data beyond container recreation |
| Nginx | Serves static files and forwards requests |
| Reverse proxy | Forwards client requests to another server |
| Vite environment variables | Supplies frontend build-time configuration |

## Five lessons to remember

**1. Every container has its own localhost.**

Use service names to communicate between containers.

**2. Containers and data have different lifecycles.**

A database container can be replaced while its named volume preserves the data.

**3. A running container is not necessarily a ready application.**

Health checks help verify service readiness.

**4. Multi-stage builds separate building from running.**

Node.js builds the React frontend; Nginx serves the final static files.

**5. Nginx gives us one entry point.**

The browser accesses the frontend and API through one host and port, while internal services remain behind it.

---

# 20. Next Milestone

The full application now runs locally through Docker Compose.

The next milestone is **AWS EC2 deployment**.

We will take the same three-container architecture and deploy it to an Ubuntu EC2 instance.

The planned architecture will be:

```text
                    INTERNET
                        |
                        v
                    USER BROWSER
                        |
                        v
                  EC2 PUBLIC IP
                        |
                        v
                Nginx / Port 80
                        |
                        v
              Docker Frontend Container
                        |
                        v
               FastAPI Container
                        |
                        v
               PostgreSQL Container
                        |
                        v
                Persistent Volume
```

The frontend container will continue to serve React through Nginx. We will configure the EC2 networking and deployment so that the application is accessible externally without exposing the backend or database ports.

We will also review the distinction between Nginx inside the frontend container and any Nginx server installed directly on the EC2 host before deciding whether an additional proxy is necessary.

**Final learning objective:** Understand how to take a working multi-container application from a local development environment and deploy it reliably on a cloud server.

---

**Milestone 2 result:** We successfully packaged the React frontend, FastAPI backend, and PostgreSQL database into three containers, connected them through Docker Compose, configured Nginx as the frontend entry point and API reverse proxy, and verified that the application works at `http://localhost:8080` with persistent database storage.