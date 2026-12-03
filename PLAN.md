
# 🚀 Dockerized FastAPI Deployment on AWS
### A Practical DevOps Project | Docker • AWS • CI/CD • Linux

---

## 📌 1. Project Overview

### What are we building?

We are building a simple **Task Management REST API** using FastAPI
and PostgreSQL.

Users will be able to:

- Create tasks.
- View all tasks.
- View individual tasks.
- Update existing tasks.
- Delete tasks.

Initially, the application will run on our local machine.

After building it, we will:

1. Package the application using Docker.
2. Run the application and database using Docker Compose.
3. Deploy the application to an AWS EC2 server.
4. Configure Nginx to handle incoming HTTP requests.
5. Automate testing and deployment using GitHub Actions.
6. Publish Docker images to Docker Hub.

### 🎯 Final Objective

Build a working application that is accessible over the internet
and automatically updates whenever new code is pushed to GitHub.

---

## 🏗️ 2. Understand the Final Architecture

Before writing code, understand how all the components
will communicate with each other.

### A. Application Development and CI/CD Flow

```mermaid
flowchart TD
    A["👨‍💻 Developer"] --> B["Write FastAPI Code"]
    B --> C["Git Commit & Push"]
    C --> D["GitHub Repository"]
    D --> E["GitHub Actions"]

    E --> F["Run Pytest"]
    F --> G["Build Docker Image"]
    G --> H["Trivy Security Scan"]
    H --> I["Push Image to Docker Hub"]
    I --> J["SSH into AWS EC2"]
    J --> K["Pull Latest Docker Image"]
    K --> L["Docker Compose Deployment"]
    L --> M["Updated Application Live"]

    style A fill:#dbeafe,stroke:#2563eb,color:#172554
    style E fill:#ede9fe,stroke:#7c3aed,color:#3b0764
    style M fill:#dcfce7,stroke:#16a34a,color:#14532d
```

### B. Application Request Flow

When a user accesses our application:

```mermaid
flowchart TD
    A["🌐 User Browser"] --> B["AWS EC2 Server"]
    B --> C["Nginx Reverse Proxy"]
    C --> D["FastAPI Docker Container"]
    D --> E["PostgreSQL Container"]
    E --> D
    D --> C
    C --> B
    B --> A

    style A fill:#dbeafe,stroke:#2563eb,color:#172554
    style C fill:#fef3c7,stroke:#d97706,color:#78350f
    style D fill:#dcfce7,stroke:#16a34a,color:#14532d
    style E fill:#ede9fe,stroke:#7c3aed,color:#3b0764
```

### C. Understand Each Component

| Technology | What it does |
|---|---|
| Python | Programming language |
| FastAPI | Builds the backend API |
| PostgreSQL | Stores application data |
| Pytest | Tests application functionality |
| Git | Tracks code changes |
| GitHub | Stores source code |
| Docker | Packages the application |
| Docker Compose | Runs multiple containers |
| AWS EC2 | Hosts the application |
| Docker Hub | Stores Docker images |
| GitHub Actions | Automates CI/CD |
| Trivy | Scans Docker images |
| SSH | Connects to the remote server |
| Nginx | Handles incoming HTTP requests |
| Ubuntu | Operating system on EC2 |

---

# 🛠️ 3. Project Implementation Roadmap

We will build this project in five milestones.

Each milestone must work before moving to the next one.

---

# 🟢 MILESTONE 1 — BUILD THE FASTAPI APPLICATION

### Goal: Build a working backend application locally.

First, we need an application that actually works before
thinking about Docker or AWS.

## Step 1.1 — Prepare the development environment

**What are we doing?**

Preparing our computer to develop a Python application.

**How to do it:**

1. Make sure Python is installed.
2. Install VS Code or use your preferred editor.
3. Create a project directory.
4. Open the project in the terminal.
5. Create a Python virtual environment.
6. Activate the environment.
7. Install FastAPI, Uvicorn, SQLAlchemy and Pytest.

**Commands to learn:**

```bash
mkdir task-management-aws
cd task-management-aws

python -m venv venv

# Linux / macOS
source venv/bin/activate

# Windows PowerShell
# .\venv\Scripts\Activate.ps1

pip install fastapi uvicorn sqlalchemy psycopg pytest httpx
```

**Understand:**

- What is a virtual environment?
- Why do we install dependencies?
- What is Uvicorn?
- What is the difference between FastAPI and Python?

**Verification:**

```bash
python --version
pip list
```

## Step 1.2 — Create the FastAPI application

**What are we doing?**

Creating the backend that receives requests and returns responses.

**How to do it:**

1. Create `app/main.py`.
2. Initialize the FastAPI application.
3. Create a basic root endpoint.
4. Create a health-check endpoint.
5. Start the application using Uvicorn.

**Example endpoints:**

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/` | Welcome message |
| GET | `/health` | Check application health |

**Run:**

```bash
uvicorn app.main:app --reload
```

Open:

`http://localhost:8000/docs`

**Understand:**

- What is an API?
- What is an endpoint?
- What are HTTP methods?
- What is Swagger UI?
- What does `--reload` do?

**Verification:**

The FastAPI application should start and Swagger UI should open.

## Step 1.3 — Implement CRUD operations

**What are we doing?**

Building the actual task-management functionality.

CRUD means:

- Create
- Read
- Update
- Delete

**Endpoints to implement:**

| HTTP Method | Endpoint | Operation |
|---|---|---|
| POST | `/tasks` | Create a task |
| GET | `/tasks` | View all tasks |
| GET | `/tasks/{id}` | View one task |
| PUT | `/tasks/{id}` | Update a task |
| DELETE | `/tasks/{id}` | Delete a task |

**How to do it:**

1. Create task schemas.
2. Define the task data structure.
3. Implement POST functionality.
4. Implement GET functionality.
5. Implement PUT functionality.
6. Implement DELETE functionality.
7. Test every endpoint using Swagger UI.

**Verification:**

You should be able to create, retrieve, update and delete tasks.

## Step 1.4 — Connect PostgreSQL

**What are we doing?**

Instead of keeping tasks temporarily in application memory,
we will store them in a PostgreSQL database.

**How to do it:**

1. Install PostgreSQL locally.
2. Create a database named `taskdb`.
3. Create a database user.
4. Configure the database connection.
5. Create SQLAlchemy models.
6. Connect FastAPI to PostgreSQL.
7. Save and retrieve task records.

**Understand:**

- What is a relational database?
- What is SQL?
- What is a database table?
- What is an ORM?
- What is SQLAlchemy?
- What is a database connection string?

**Verification:**

Create tasks, restart the application and confirm that
the previously saved tasks still exist.

## Step 1.5 — Write automated tests

**What are we doing?**

Making sure our application behaves correctly.

**How to do it:**

1. Create a `tests/` directory.
2. Write tests for the API endpoints.
3. Test task creation.
4. Test retrieving tasks.
5. Test updating tasks.
6. Test deleting tasks.
7. Test invalid requests.
8. Execute tests using Pytest.

**Command:**

```bash
pytest -v
```

**Verification:**

All tests should pass.

### ✅ Milestone 1 Completion Checklist

- [ ] FastAPI application runs locally.
- [ ] Swagger UI works.
- [ ] All CRUD endpoints work.
- [ ] PostgreSQL connection works.
- [ ] Data is saved persistently.
- [ ] Automated tests pass.

**Final result:** A fully functional Task Management API.

---

# 🐳 MILESTONE 2 — DOCKERIZE THE APPLICATION

### Goal: Run FastAPI and PostgreSQL using Docker.

Now that our application works locally, we will package it
so it can run consistently on different machines.

## Step 2.1 — Understand Docker

**What are we doing?**

Learning how Docker packages and runs applications.

**Understand these concepts:**

| Concept | Meaning |
|---|---|
| Image | Package containing application and dependencies |
| Container | Running instance of an image |
| Dockerfile | Instructions to build an image |
| Volume | Persistent storage |
| Network | Communication between containers |
| Port mapping | Exposes a container service |

## Step 2.2 — Create a Dockerfile

**What are we doing?**

Writing instructions that tell Docker how to package FastAPI.

**How to do it:**

1. Select an appropriate Python base image.
2. Set the working directory.
3. Copy dependency files.
4. Install dependencies.
5. Copy application source code.
6. Configure the application startup command.

**Build the image:**

```bash
docker build -t task-api:local .
```

**Run the container:**

```bash
docker run -p 8000:8000 task-api:local
```

**Verification:**

Open `http://localhost:8000/docs`.

## Step 2.3 — Introduce Docker Compose

**What are we doing?**

Running FastAPI and PostgreSQL together.

Instead of starting each container manually,
Docker Compose manages both services.

**How to do it:**

1. Create `docker-compose.yml`.
2. Define the FastAPI service.
3. Define the PostgreSQL service.
4. Configure environment variables.
5. Create a Docker network.
6. Configure a persistent database volume.
7. Add health checks.
8. Start the services.

**Commands:**

```bash
docker compose up -d --build

docker compose ps

docker compose logs -f

docker compose down
```

**Understand:**

- How containers communicate.
- Why PostgreSQL needs persistent storage.
- Why passwords should not be hardcoded.
- How environment variables work.

**Verification:**

- FastAPI container starts.
- PostgreSQL container starts.
- FastAPI connects to PostgreSQL.
- Database data survives container recreation.

### ✅ Milestone 2 Completion Checklist

- [ ] Dockerfile works.
- [ ] Docker image builds.
- [ ] FastAPI container runs.
- [ ] PostgreSQL container runs.
- [ ] Docker Compose works.
- [ ] Container networking works.
- [ ] Persistent storage works.

**Final result:** The complete application runs using Docker Compose.

---

# ☁️ MILESTONE 3 — DEPLOY THE APPLICATION TO AWS

### Goal: Make our application accessible over the internet.

Now we move from our local machine to a real cloud server.

## Step 3.1 — Prepare AWS

**What are we doing?**

Creating an AWS environment for our application.

**How to do it:**

1. Create an AWS account.
2. Enable MFA on the root account.
3. Configure a billing budget and alerts.
4. Choose an AWS region.
5. Understand the AWS Management Console.
6. Learn basic IAM permissions.

**Understand:**

- What is cloud computing?
- What is AWS?
- What is IAM?
- What is an AWS region?
- Why do cloud services cost money?

## Step 3.2 — Create an EC2 instance

**What are we doing?**

Creating a virtual Linux server in AWS.

Think of EC2 as renting a computer in the cloud.

**How to do it:**

1. Open AWS EC2.
2. Launch an instance.
3. Select Ubuntu Server.
4. Choose an appropriate instance size.
5. Configure a key pair.
6. Configure its Security Group.
7. Launch the instance.
8. Obtain its public IP address.

**Understand:**

- What is a virtual machine?
- What is EC2?
- What is a key pair?
- What is a Security Group?
- What is a public IP?

## Step 3.3 — Connect using SSH

**What are we doing?**

Accessing our remote Ubuntu server from our computer.

**Command example:**

```bash
ssh -i your-key.pem ubuntu@YOUR_EC2_PUBLIC_IP
```

**How to do it:**

1. Locate your private key.
2. Configure its permissions where necessary.
3. Connect to the EC2 instance.
4. Update Ubuntu packages.
5. Explore the Linux filesystem.
6. Learn basic server administration.

**Understand:**

- What is SSH?
- How does SSH authentication work?
- What is a Linux user?
- What are file permissions?
- How do we manage Linux services?

## Step 3.4 — Install Docker on EC2

**What are we doing?**

Preparing the remote server to run our application containers.

**How to do it:**

1. Install Docker Engine.
2. Install Docker Compose plugin.
3. Configure Docker permissions.
4. Verify the installation.
5. Test Docker using a simple container.

**Commands to learn:**

```bash
docker --version
docker compose version
docker run hello-world
```

## Step 3.5 — Deploy the application

**What are we doing?**

Running our Dockerized application on AWS EC2.

**How to do it:**

1. Transfer or clone the project onto EC2.
2. Configure production environment variables.
3. Configure Docker Compose.
4. Start the application.
5. Check container status.
6. Test the application through the EC2 public IP.

**Verification:**

Your FastAPI application should be accessible from your browser.

## Step 3.6 — Configure Nginx

**What are we doing?**

Using Nginx to receive incoming web requests and forward them
to our FastAPI application.

**How to do it:**

1. Install Nginx on Ubuntu.
2. Create an Nginx configuration.
3. Configure FastAPI as the upstream application.
4. Configure reverse proxy rules.
5. Restart Nginx.
6. Test the application through Nginx.

**Understand:**

- What is a web server?
- What is a reverse proxy?
- How does HTTP traffic flow?
- Why should application ports not be exposed unnecessarily?

**Verification:**

Access the application using the EC2 public IP through Nginx.

### Request Flow

```mermaid
flowchart TD
    A["Browser"] --> B["EC2 Public IP :80"]
    B --> C["Nginx"]
    C --> D["FastAPI :8000"]
    D --> E["PostgreSQL :5432"]

    style A fill:#dbeafe,stroke:#2563eb,color:#172554
    style C fill:#fef3c7,stroke:#d97706,color:#78350f
    style D fill:#dcfce7,stroke:#16a34a,color:#14532d
```

### Important Security Rules

- Restrict SSH access to your trusted IP.
- Expose HTTP port 80 for public access.
- Do not expose PostgreSQL port 5432 publicly.
- Do not expose FastAPI port 8000 publicly when Nginx is the entry point.
- Never upload private SSH keys to GitHub.

### ✅ Milestone 3 Completion Checklist

- [ ] AWS account configured.
- [ ] EC2 instance running.
- [ ] SSH connection works.
- [ ] Ubuntu configured.
- [ ] Docker installed.
- [ ] Application deployed.
- [ ] Nginx configured.
- [ ] Application accessible online.

**Final result:** Your application is running on AWS EC2.

---

# ⚙️ MILESTONE 4 — AUTOMATE CI/CD WITH GITHUB ACTIONS

### Goal: Automatically test, build and deploy application updates.

This is the most important DevOps part of the project.

Until now, we deployed the application manually.

Now we will automate the entire process.

## Step 4.1 — Create a GitHub repository

**What are we doing?**

Storing our application source code on GitHub.

**How to do it:**

1. Create a GitHub repository.
2. Initialize Git locally.
3. Create a `.gitignore` file.
4. Commit the source code.
5. Push the project to GitHub.
6. Understand branches and commits.

**Commands:**

```bash
git init
git add .
git commit -m "Initial project"
git branch -M main
git remote add origin YOUR_REPOSITORY_URL
git push -u origin main
```

## Step 4.2 — Configure GitHub Actions

**What are we doing?**

Creating an automated workflow that runs whenever
we push code to GitHub.

**How to do it:**

1. Create `.github/workflows/`.
2. Create a workflow YAML file.
3. Configure push and pull request triggers.
4. Set up Python.
5. Install dependencies.
6. Run Pytest.
7. Inspect workflow results.

**Understand:**

- What is CI?
- What is a workflow?
- What are jobs and steps?
- What are GitHub-hosted runners?
- How do we debug failed workflows?

**Verification:**

Push a code change and confirm that tests run automatically.

## Step 4.3 — Automate Docker image building

**What are we doing?**

Making GitHub Actions build Docker images automatically.

**How to do it:**

1. Add Docker build steps to the workflow.
2. Configure image tags.
3. Build the image.
4. Verify the build succeeds.
5. Use the Git commit SHA as an image tag.

**Understand:**

- What is automated image building?
- What is a Docker tag?
- What is a Git commit SHA?
- Why should each deployment have a unique image tag?

## Step 4.4 — Scan Docker images using Trivy

**What are we doing?**

Checking Docker images for known security vulnerabilities.

**How to do it:**

1. Add Trivy to GitHub Actions.
2. Scan the built image.
3. Review the scan results.
4. Configure a severity threshold.
5. Stop publishing if the configured security policy fails.

**Understand:**

- What is a CVE?
- What is a vulnerability?
- What are HIGH and CRITICAL severity levels?
- Why is image scanning important?

## Step 4.5 — Push images to Docker Hub

**What are we doing?**

Publishing Docker images to a remote container registry.

**How to do it:**

1. Create a Docker Hub account.
2. Create a Docker repository.
3. Configure Docker Hub credentials in GitHub Secrets.
4. Authenticate GitHub Actions.
5. Push the image to Docker Hub.
6. Verify that the image is available.

**Understand:**

- What is a container registry?
- Why do we need Docker Hub?
- How do image tags work?
- How do GitHub Secrets protect credentials?

## Step 4.6 — Automate deployment using SSH

**What are we doing?**

Making GitHub Actions deploy the latest image to AWS EC2.

**How to do it:**

1. Store the EC2 SSH private key securely in GitHub Secrets.
2. Configure the EC2 deployment directory.
3. Create a deployment script.
4. Connect GitHub Actions to EC2.
5. Authenticate EC2 with Docker Hub.
6. Pull the new image.
7. Restart the application using Docker Compose.
8. Verify the application health endpoint.

**Understand:**

- What is remote deployment?
- How does SSH automation work?
- How does Docker pull images?
- How does Docker Compose restart services?
- What happens when deployment fails?

### Complete CI/CD Workflow

```mermaid
flowchart TD
    A["Developer pushes code"] --> B["GitHub Actions"]
    B --> C["Install Dependencies"]
    C --> D["Run Pytest"]
    D --> E{"Tests Passed?"}

    E -->|No| F["Stop Pipeline"]
    E -->|Yes| G["Build Docker Image"]

    G --> H["Trivy Security Scan"]
    H --> I{"Security Policy Passed?"}

    I -->|No| J["Stop Publishing"]
    I -->|Yes| K["Push Image to Docker Hub"]

    K --> L["SSH into EC2"]
    L --> M["Pull New Image"]
    M --> N["Docker Compose Up"]
    N --> O["Health Check"]
    O --> P["Application Updated"]

    style F fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
    style J fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
    style P fill:#dcfce7,stroke:#16a34a,color:#14532d
```

### ✅ Milestone 4 Completion Checklist

- [ ] GitHub repository created.
- [ ] GitHub Actions workflow configured.
- [ ] Tests run automatically.
- [ ] Docker image builds automatically.
- [ ] Trivy security scanning works.
- [ ] Docker image is pushed to Docker Hub.
- [ ] GitHub Actions connects to EC2.
- [ ] EC2 pulls the updated image.
- [ ] Application deploys automatically.
- [ ] Health check succeeds.

**Final result:** Every successful push to `main` automatically
tests, builds, scans, publishes and deploys the application.

---

# 🧪 MILESTONE 5 — FINAL TESTING AND DOCUMENTATION

### Goal: Make the project reliable and presentable for job applications.

## Step 5.1 — Test the complete application

Check:

- [ ] Can users create tasks?
- [ ] Can users view tasks?
- [ ] Can users update tasks?
- [ ] Can users delete tasks?
- [ ] Does PostgreSQL preserve data after restarts?
- [ ] Does the application work through Nginx?
- [ ] Is the application accessible online?

## Step 5.2 — Test the CI/CD pipeline

Perform a real deployment test:

1. Change something in the FastAPI application.
2. Commit the change.
3. Push to GitHub.
4. Open GitHub Actions.
5. Watch the automated workflow.
6. Verify Docker image publishing.
7. Verify EC2 deployment.
8. Open the application in your browser.
9. Confirm that your change is live.

## Step 5.3 — Learn basic troubleshooting

Practice checking:

```bash
# Check running containers
docker ps

# Check all containers
docker ps -a

# Inspect application logs
docker compose logs -f app

# Inspect container details
docker inspect CONTAINER_NAME

# Check Docker Compose services
docker compose ps

# Check Nginx status
sudo systemctl status nginx

# Check Nginx logs
sudo tail -f /var/log/nginx/error.log

# Check disk usage
df -h

# Check memory
free -h
```

Understand how to identify:

- Application startup failures.
- Database connection errors.
- Docker container failures.
- Nginx configuration errors.
- SSH authentication problems.
- Failed GitHub Actions workflows.

## Step 5.4 — Document the project

Create a professional `README.md` containing:

1. Project overview.
2. Technologies used.
3. Architecture diagram.
4. Application features.
5. Local installation instructions.
6. Docker setup instructions.
7. AWS deployment instructions.
8. CI/CD workflow explanation.
9. Security practices.
10. Screenshots of successful deployment.

## Step 5.5 — Clean up AWS resources

After completing the project:

- Review AWS billing.
- Delete unused resources.
- Remove unnecessary Docker images.
- Stop or terminate resources you no longer need.
- Remove unused SSH keys and credentials.
- Retain only the resources you intentionally want to keep.

### ✅ Milestone 5 Completion Checklist

- [ ] All API endpoints tested.
- [ ] Database persistence verified.
- [ ] Automated deployment verified.
- [ ] Application logs inspected.
- [ ] Deployment troubleshooting practiced.
- [ ] README completed.
- [ ] Architecture diagram included.
- [ ] Screenshots included.
- [ ] AWS costs reviewed.

**Final result:** A completed, documented and demonstrable DevOps project.

---

# 📁 4. Expected Project Structure

As we develop the project, our repository will gradually
look similar to this:

```text
task-management-aws/
│
├── app/
│   ├── __init__.py
│   ├── main.py
│   ├── database.py
│   ├── models.py
│   ├── schemas.py
│   ├── crud.py
│   └── config.py
│
├── tests/
│   ├── __init__.py
│   └── test_tasks.py
│
├── .github/
│   └── workflows/
│       └── ci-cd.yml
│
├── deploy/
│   ├── docker-compose.prod.yml
│   ├── deploy.sh
│   └── nginx.conf
│
├── Dockerfile
├── .dockerignore
├── .gitignore
├── requirements.txt
├── docker-compose.yml
├── .env.example
└── README.md
```

*We will create these files only when they are needed.*

---

# 🔐 5. Security Practices

Security is part of the project, not an optional final step.

- Never upload `.env` files containing real passwords.
- Never commit private SSH keys.
- Use GitHub Secrets for deployment credentials.
- Use strong database passwords.
- Restrict SSH access to trusted IP addresses.
- Do not expose PostgreSQL publicly.
- Do not expose FastAPI directly when Nginx is the entry point.
- Scan Docker images using Trivy.
- Use unique image tags for deployments.
- Keep Ubuntu and Docker updated.

---

# 💼 6. What Skills Will This Project Demonstrate?

| Skill | Practical experience |
|---|---|
| Python | Backend development |
| FastAPI | REST API development |
| PostgreSQL | Database integration |
| Linux | Remote server administration |
| Git | Version control |
| Docker | Containerization |
| Docker Compose | Multi-container applications |
| AWS EC2 | Cloud deployment |
| GitHub Actions | CI/CD automation |
| Docker Hub | Image publishing |
| Trivy | Container security scanning |
| SSH | Remote deployment |
| Nginx | Reverse proxy configuration |
| Troubleshooting | Debugging real deployment issues |

---

# 🏁 7. Final Project Outcome

At the end, you will have:

- A working Task Management API.
- A PostgreSQL database.
- A Dockerized application.
- A Docker Compose configuration.
- An AWS EC2 Ubuntu server.
- An Nginx reverse proxy.
- A Docker Hub repository.
- Automated GitHub Actions workflows.
- Automated testing and security scanning.
- Automated deployment to AWS.
- A professional GitHub project with documentation.

### The final workflow:

```text
       YOU WRITE CODE
              |
              v
        PUSH TO GITHUB
              |
              v
       GITHUB ACTIONS
              |
              v
       AUTOMATED TESTS
              |
              v
        DOCKER BUILD
              |
              v
        TRIVY SCAN
              |
              v
        DOCKER HUB
              |
              v
         SSH TO EC2
              |
              v
       PULL NEW IMAGE
              |
              v
      DOCKER COMPOSE
              |
              v
       NGINX + FASTAPI
              |
              v
       POSTGRESQL
              |
              v
      APPLICATION LIVE 🚀
```

---

# 📚 8. How We Will Learn and Build This Project

We will follow one important principle:

**Understand → Implement → Test → Troubleshoot → Move Forward**

For every step, we will:

1. Understand what we are building.
2. Understand why we need it.
3. Learn the required concepts.
4. Install and configure the necessary tools.
5. Write the actual code.
6. Execute commands one by one.
7. Verify the expected result.
8. Practice troubleshooting.
9. Move to the next step.

I will explain important commands rather than simply
giving you commands to copy.

We will not skip fundamentals, but we will also avoid
unnecessary complexity.

---

## 🚀 STARTING POINT

**Current progress: Project roadmap defined.**

Our first task is:

### MILESTONE 1 — STEP 1.1
Prepare the development environment and create the project structure.

We will start with FastAPI, Python and PostgreSQL.
We will not touch AWS or CI/CD until the application works locally.

**One milestone at a time. One working result at a time.**
