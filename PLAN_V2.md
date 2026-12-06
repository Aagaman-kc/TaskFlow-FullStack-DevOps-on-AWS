# TaskFlow — DevOps Portfolio Project

## Project Overview

**Project:** Task Management API deployed on AWS EC2  
**Goal:** Build a simple task management application and deploy it using practical DevOps tools and workflows.

This project is designed to demonstrate the skills expected in junior DevOps, Cloud, and Platform Engineering roles.

The application itself will remain intentionally simple. The focus is on understanding how software is packaged, tested, deployed, exposed to users, and maintained in a cloud environment.

### Technology Stack

| Area | Technology |
|---|---|
| Backend | Python, FastAPI |
| Frontend | HTML, CSS, JavaScript |
| Database | PostgreSQL |
| Database driver | Psycopg 3 |
| Testing | Pytest, HTTPX |
| Containerization | Docker |
| Container orchestration | Docker Compose |
| Cloud | AWS EC2, Ubuntu |
| Web server / reverse proxy | Nginx |
| Source control | Git, GitHub |
| CI/CD | GitHub Actions |
| Container registry | Docker Hub |
| Image security | Trivy |
| Deployment | SSH and Docker Compose |

### Final Architecture

The final application will follow this architecture:

```text
                  USER
                   |
                   v
              Web Browser
                   |
                   v
             AWS EC2 Instance
                   |
                   v
                 Nginx
              Port 80 / HTTP
                   |
          +--------+--------+
          |                 |
          v                 v
      Frontend           FastAPI
   HTML/CSS/JS          Port 8000
                            |
                            v
                       PostgreSQL
                       Port 5432
                            |
                            v
                     Persistent Volume
```

Nginx will serve the frontend and forward API requests to FastAPI. FastAPI will communicate with PostgreSQL through the internal Docker network.

PostgreSQL will not be exposed publicly. The FastAPI application will only be reachable through the intended local reverse-proxy connection on the EC2 host.

### CI/CD Architecture

```text
       Developer
           |
           v
      Git Push
           |
           v
        GitHub
           |
           v
    GitHub Actions
           |
           v
     Run Pytest
           |
           v
    Build Docker Image
           |
           v
      Trivy Scan
           |
           v
     Docker Hub
           |
           v
     SSH into EC2
           |
           v
    Pull New Image
           |
           v
    Docker Compose
           |
           v
    Updated Application
```

Images will be tagged using the Git commit SHA so that deployments can identify exactly which version is running.

---

# Project Milestones

Each milestone is intended to be completed as one working session. Complete its implementation and verification before moving to the next milestone.

## Milestone 1 — Complete the Frontend and Connect It to FastAPI

### Context

The backend and database are already implemented, and the CRUD endpoints have been manually tested.

However, an API alone is not a complete user-facing application. A user should be able to interact with the system through a browser without manually sending HTTP requests.

In this milestone, finish the existing HTML, CSS, and JavaScript frontend and connect it to the FastAPI backend.

Keep the frontend simple. The purpose is to understand how a browser communicates with an API, how requests and responses work, and how frontend code handles application data.

### Objectives

- Finish the HTML structure.
- Complete the CSS styling.
- Implement JavaScript functionality.
- Connect the frontend to FastAPI.
- Implement all required task operations.
- Handle loading states and errors.
- Verify the application through a browser.

### Implementation Process

**1. Complete the HTML structure**

The interface should contain:

- Application title and navigation/header area.
- Form for creating a task.
- Task title input.
- Task description input.
- Task list container.
- Completion status indicator.
- Edit functionality.
- Delete functionality.
- Empty-state message when no tasks exist.

**2. Complete the CSS**

Make the interface clean and readable.

Include:

- Consistent spacing and typography.
- Responsive layout.
- Clear form styling.
- Task cards or rows.
- Buttons with distinguishable actions.
- Visual distinction between completed and incomplete tasks.
- Basic mobile responsiveness.

Avoid unnecessary animation or complicated design systems.

**3. Implement JavaScript API communication**

Use the browser's `fetch()` API.

The frontend should communicate with these existing endpoints:

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/health` | Check backend health |
| POST | `/tasks` | Create a task |
| GET | `/tasks` | Retrieve all tasks |
| GET | `/tasks/{task_id}` | Retrieve one task |
| PUT | `/tasks/{task_id}` | Update a task |
| DELETE | `/tasks/{task_id}` | Delete a task |

Implement the following frontend functions:

- `fetchTasks()` — retrieve and display tasks.
- `createTask()` — submit a new task.
- `updateTask()` — update task information.
- `deleteTask()` — delete a task.
- `toggleTaskCompletion()` — change completion status if supported by the current API.
- `renderTasks()` — display the retrieved task data.
- `showError()` — display useful error messages.

Use relative API paths such as `/tasks` when the frontend is served through Nginx in the final deployment. During local development, use the appropriate local API origin if the frontend is served separately.

**4. Handle application states**

The frontend should handle:

- Empty task lists.
- API connection failures.
- Invalid form input.
- Successful task creation.
- Successful updates.
- Successful deletion.
- Loading while retrieving tasks.

**5. Test the frontend and backend together**

Start the backend and database using the existing working setup.

Open the frontend in a browser and verify that browser actions result in the expected API behavior.

### Verification Checklist

- [ ] Frontend loads successfully.
- [ ] Tasks are retrieved from FastAPI.
- [ ] New tasks can be created.
- [ ] Existing tasks can be updated.
- [ ] Tasks can be deleted.
- [ ] Completion status works if supported by the API.
- [ ] Errors are displayed appropriately.
- [ ] Browser console has no unexpected JavaScript errors.
- [ ] Backend logs show the expected API requests.

**Milestone completion condition:** A user can manage tasks through the browser without manually interacting with the API.

---

## Milestone 2 — Backend Reliability and Automated Testing

### Context

Manually testing an API is useful during development, but it does not provide a repeatable way to verify that the application continues working after changes.

DevOps workflows depend on automated testing because deployments should not publish broken application versions.

In this milestone, improve the backend's basic reliability and build an automated test suite.

Continue using FastAPI, Psycopg 3, and raw SQL. Do not introduce SQLAlchemy or Alembic.

### Objectives

- Review the existing FastAPI implementation.
- Improve request validation.
- Review database connection handling.
- Create automated API tests.
- Verify expected success and failure responses.

### Implementation Process

**1. Review backend structure**

Review:

- `backend/main.py`
- `backend/database.py`
- `requirements.txt`

Understand the responsibilities of each file.

`main.py` should handle API routes, request validation, and application lifecycle.

`database.py` should handle PostgreSQL connections and table initialization.

**2. Review database connection management**

Check that database connections and cursors are closed correctly, including when an exception occurs.

Psycopg context managers can simplify this:

```python
with get_connection() as conn:
    with conn.cursor() as cur:
        cur.execute(
            "SELECT * FROM tasks WHERE id = %s",
            (task_id,)
        )
        result = cur.fetchone()
```

Understand transaction handling, commits, and rollbacks rather than changing the code without understanding the behavior.

**3. Review input validation**

Use Pydantic validation for task inputs.

For example:

```python
from pydantic import BaseModel, Field

class TaskCreate(BaseModel):
    title: str = Field(min_length=1, max_length=255)
    description: str | None = None
```

Ensure invalid requests are rejected appropriately.

**4. Create automated tests**

Create:

```text
tests/
└── test_tasks.py
```

Use:

- Pytest.
- HTTPX.
- FastAPI's test client.

Test the following:

| Test | Expected behavior |
|---|---|
| Health check | Returns successful response |
| Create task | Creates a task |
| Get all tasks | Returns task list |
| Get one task | Returns requested task |
| Update task | Updates task data |
| Delete task | Deletes task |
| Invalid task | Returns validation error |
| Missing task | Returns appropriate not-found response |

Use a controlled test database or isolated test setup so tests do not unintentionally modify development data.

**5. Run the tests**

Install dependencies and run:

```bash
pytest -v
```

Understand the difference between a passing test, a failing test, and a test setup problem.

### Verification Checklist

- [ ] Backend code reviewed.
- [ ] Database connection handling reviewed.
- [ ] Input validation works.
- [ ] Pytest suite created.
- [ ] CRUD tests pass.
- [ ] Invalid inputs are tested.
- [ ] Tests can run repeatedly.
- [ ] Test execution does not damage development data.

**Milestone completion condition:** The application has a repeatable automated test suite that verifies its important API functionality.

---

## Milestone 3 — Docker Fundamentals and Application Containerization

### Context

An application that works on one computer may behave differently on another because of differences in Python versions, installed dependencies, operating systems, or environment configuration.

Docker addresses this problem by packaging an application and its runtime dependencies into a container image.

In this milestone, understand Docker fundamentals and review the existing working Docker image.

### Objectives

- Understand images and containers.
- Understand Dockerfiles.
- Understand container ports and environment variables.
- Review the FastAPI Dockerfile.
- Build and run the application container.
- Verify the containerized application.

### Concepts to Understand

**Docker image:** A packaged application template containing the application code, runtime, and required dependencies.

**Container:** A running instance of an image.

**Dockerfile:** Instructions Docker uses to build an image.

**Port mapping:** A way to make a container port reachable through a host port.

**Environment variables:** Configuration values supplied when a container runs.

### Implementation Process

**1. Review the Dockerfile**

Understand:

- Base image.
- Working directory.
- Dependency installation.
- File copying.
- Exposed application port.
- Startup command.

A simplified example:

```dockerfile
FROM python:3.12-slim

WORKDIR /app

COPY requirements.txt .

RUN pip install --no-cache-dir -r requirements.txt

COPY backend/ ./backend/

CMD ["uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8000"]
```

Adjust the Dockerfile to match the actual repository layout. Do not blindly copy this example if the current file structure is different.

**2. Understand Docker image layers**

Learn how Docker builds images from instructions and why dependency installation is often placed before application code copying.

**3. Build the image**

```bash
docker build -t taskflow-api .
```

**4. Inspect the image**

```bash
docker images
docker image inspect taskflow-api
```

**5. Run the container**

Run the container with the required environment variables and database connectivity.

For example, a standalone API container needs to be able to reach PostgreSQL through the correct network and connection string.

**6. Inspect container behavior**

```bash
docker ps
docker logs <container_name>
docker inspect <container_name>
```

Understand the difference between a running container and an image stored locally.

### Verification Checklist

- [ ] Dockerfile reviewed and understood.
- [ ] Docker image builds successfully.
- [ ] Image appears in local image list.
- [ ] Container starts successfully.
- [ ] FastAPI is reachable through the mapped port.
- [ ] Application logs can be inspected.
- [ ] Environment variables are configured correctly.
- [ ] No secrets are baked into the image.

**Milestone completion condition:** The FastAPI application runs successfully inside a Docker container.

---

## Milestone 4 — Docker Compose, Networking, and Persistent Storage

### Context

The application requires multiple components:

- FastAPI.
- PostgreSQL.
- Eventually, Nginx.

Running each container independently becomes inconvenient because they need to communicate with one another and share configuration.

Docker Compose provides a way to define and manage multiple related containers using one YAML configuration file.

This milestone focuses on understanding how containers communicate and how database data survives container recreation.

### Objectives

- Understand Docker Compose.
- Define application services.
- Configure internal networking.
- Configure environment variables.
- Configure PostgreSQL persistent storage.
- Add health checks.
- Verify database persistence.

### Implementation Process

**1. Review the Compose configuration**

Create or review:

```text
docker-compose.yml
```

The configuration should define:

- FastAPI service.
- PostgreSQL service.
- Internal Docker network.
- Persistent PostgreSQL volume.
- Environment variables.
- Service dependencies.
- Health checks where appropriate.

**2. Understand service discovery**

Within a Compose network, services can communicate using their service names.

For example, the API should use the PostgreSQL service name as its database hostname rather than `localhost`.

Understand why `localhost` inside a container refers to that container itself.

**3. Configure persistent storage**

PostgreSQL data should be stored in a named Docker volume.

Understand the difference between:

- Container filesystem.
- Bind mount.
- Named volume.

A named volume ensures database data is not lost simply because the PostgreSQL container is recreated.

**4. Configure environment variables**

Keep credentials outside source code.

Use:

```text
.env
.env.example
```

The actual `.env` file must be excluded from Git.

**5. Configure service health checks**

Understand why starting a container does not necessarily mean the service inside it is ready.

Configure PostgreSQL readiness checks and ensure the application handles database availability appropriately.

**6. Operate the application through Compose**

```bash
docker compose up -d
docker compose ps
docker compose logs
docker compose down
```

Understand what each command does.

**7. Verify persistence**

Create tasks, stop and recreate the containers, and confirm that the database records remain available.

Do not use `docker compose down -v` during the persistence test because that removes named volumes.

### Verification Checklist

- [ ] Compose configuration works.
- [ ] API and PostgreSQL containers start.
- [ ] API can communicate with PostgreSQL.
- [ ] Database credentials are supplied through environment variables.
- [ ] PostgreSQL is not publicly exposed.
- [ ] Named volume is configured.
- [ ] Health checks work.
- [ ] Data survives container recreation.
- [ ] Logs can be inspected through Compose.

**Milestone completion condition:** The complete backend and database run reliably through Docker Compose, with persistent database storage.

---

## Milestone 5 — AWS Fundamentals, Account Security, and EC2 Preparation

### Context

The application currently runs locally. The next step is to deploy it on a cloud server.

AWS EC2 provides virtual machines that can run applications similarly to physical or local servers.

Before launching an instance, understand the basic cloud concepts and configure the account carefully. Cloud resources can generate costs even when they are not actively being used.

### Objectives

- Understand basic AWS concepts.
- Prepare the AWS account.
- Configure account security.
- Set up a budget alert.
- Understand EC2 and its networking.
- Plan the minimum-cost deployment.

### Concepts to Understand

**AWS Region:** The geographical area where AWS resources are hosted.

**Availability Zone:** An isolated location within an AWS Region.

**EC2:** A virtual machine service.

**AMI:** The machine image used to launch an EC2 instance.

**Instance type:** The compute and memory configuration of an EC2 instance.

**Security Group:** A virtual firewall controlling inbound and outbound traffic.

**Key pair:** Credentials used to authenticate SSH access to an EC2 instance.

**Public IP:** An IP address that allows external network access, subject to network and firewall configuration.

### Implementation Process

**1. Review AWS account security**

- Enable multi-factor authentication where available.
- Protect account credentials.
- Avoid using root credentials for routine work.
- Understand IAM users and roles at a basic level.

**2. Configure cost awareness**

- Create an AWS Budget.
- Configure a billing alert.
- Review EC2 pricing.
- Understand possible charges for storage, public IPv4 addresses, data transfer, and other resources.

**3. Select the deployment Region**

Choose a region appropriate for your location and expected latency, while comparing the cost of available instance types.

**4. Understand EC2 networking**

Learn:

- VPC.
- Subnet.
- Route table.
- Internet Gateway.
- Public IP.
- Security Group.

You do not need to build a complex custom network for this project.

**5. Plan the instance**

Use a small eligible Ubuntu EC2 instance that can run the application within the available budget.

Check the current AWS pricing and free-tier or promotional eligibility before launching anything. Do not assume a particular instance is free.

### Verification Checklist

- [ ] AWS account access secured.
- [ ] MFA configured where available.
- [ ] Budget alert configured.
- [ ] AWS Region selected.
- [ ] EC2 concepts understood.
- [ ] Security Group concepts understood.
- [ ] Instance pricing reviewed.
- [ ] Deployment cost plan established.

**Milestone completion condition:** The AWS account is prepared and the EC2 deployment configuration is understood before launching resources.

---

## Milestone 6 — Launch EC2, Configure Ubuntu, and Learn Essential Linux Operations

### Context

An EC2 instance is a virtual machine, but it still requires operating-system administration.

A DevOps engineer should be comfortable connecting to a Linux server, inspecting its resources, managing services, navigating files, and troubleshooting application processes.

This milestone prepares the server to host the application.

### Objectives

- Launch an Ubuntu EC2 instance.
- Configure SSH access.
- Connect to the server.
- Learn essential Linux commands.
- Install Docker and Docker Compose.
- Prepare the server environment.

### Implementation Process

**1. Launch an EC2 instance**

Configure:

- Ubuntu Server AMI.
- Appropriate small instance type.
- SSH key pair.
- Appropriate storage size.
- Security Group.

Only open the ports required for the project.

Initially, allow SSH only from your own trusted IP address where practical.

**2. Connect through SSH**

Use the downloaded private key and the EC2 public IP.

Example:

```bash
chmod 400 taskflow-key.pem

ssh -i taskflow-key.pem ubuntu@<EC2_PUBLIC_IP>
```

Understand why SSH uses a private key and why the key file must be protected.

**3. Learn essential Linux operations**

Practice:

```bash
pwd
ls -la
cd
mkdir
touch
cp
mv
rm
cat
less
grep
find
```

Understand permissions:

```bash
chmod
chown
```

Inspect system resources:

```bash
df -h
free -h
top
ps aux
```

Inspect networking:

```bash
ip addr
ss -tulpn
curl
```

**4. Understand Linux services and logs**

Practice:

```bash
systemctl status
systemctl restart
journalctl
```

Understand how Linux services start, stop, and report errors.

**5. Update Ubuntu**

```bash
sudo apt update
sudo apt upgrade -y
```

**6. Install Docker and Docker Compose**

Install Docker using the official Docker installation instructions for Ubuntu.

Verify:

```bash
docker --version
docker compose version
```

Configure Docker permissions carefully and understand the security implications of membership in the Docker group.

**7. Prepare the deployment directory**

Create a dedicated directory for the application and its deployment configuration.

### Verification Checklist

- [ ] EC2 instance launched.
- [ ] SSH access works.
- [ ] Linux commands practiced.
- [ ] System resources inspected.
- [ ] Docker installed.
- [ ] Docker Compose installed.
- [ ] Docker can run containers.
- [ ] Deployment directory prepared.
- [ ] SSH private key protected.

**Milestone completion condition:** The Ubuntu EC2 server is accessible, prepared, and capable of running Docker containers.

---

## Milestone 7 — Manual EC2 Deployment and Nginx Reverse Proxy

### Context

Before automating deployment, it is important to understand how a manual deployment works.

A deployment pipeline is essentially an automated version of steps that an engineer could perform manually.

In this milestone, deploy the application to EC2 using Docker Compose, configure Nginx, and verify that users can access the application through the server's public address.

### Objectives

- Transfer or clone the project onto EC2.
- Configure production environment variables.
- Run the application using Docker Compose.
- Configure Nginx.
- Understand reverse proxy behavior.
- Verify external application access.

### Implementation Process

**1. Prepare the project on EC2**

Clone the GitHub repository or transfer the required files.

Ensure that secrets are not included in the repository.

**2. Configure the server environment**

Create the production `.env` file directly on the server.

Use strong credentials and do not commit the file to Git.

Configure the database connection using the Compose service name.

**3. Deploy the application**

Run the Compose configuration on EC2.

Verify that:

- FastAPI starts.
- PostgreSQL starts.
- Database initialization works.
- The API can connect to PostgreSQL.

**4. Bind the API appropriately**

The FastAPI container should be published to the host loopback interface rather than all public interfaces.

For example:

```yaml
ports:
  - "127.0.0.1:8000:8000"
```

This allows host Nginx to reach FastAPI without exposing port 8000 publicly.

**5. Install Nginx**

Install Nginx on Ubuntu and understand its role as a web server and reverse proxy.

**6. Configure Nginx**

Nginx should:

- Serve the static frontend files.
- Forward API requests to FastAPI.
- Listen on the appropriate public HTTP port.
- Return the correct frontend content.
- Forward the required request headers.

A simplified conceptual configuration:

```nginx
server {
    listen 80;
    server_name _;

    root /var/www/taskflow;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    location /tasks {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }

    location /health {
        proxy_pass http://127.0.0.1:8000;
    }
}
```

Adjust the configuration to match the actual API routes and static file layout.

**7. Validate Nginx**

```bash
sudo nginx -t
sudo systemctl reload nginx
sudo systemctl status nginx
```

**8. Configure the Security Group**

Allow inbound HTTP traffic on port 80.

Do not expose PostgreSQL port 5432 or FastAPI port 8000 publicly.

**9. Test the application externally**

Access the EC2 public IP through a browser.

Verify frontend functionality and API requests.

### Verification Checklist

- [ ] Application deployed on EC2.
- [ ] PostgreSQL is running.
- [ ] FastAPI is running.
- [ ] Nginx installed and configured.
- [ ] Nginx serves the frontend.
- [ ] Nginx forwards API requests correctly.
- [ ] Application accessible through public HTTP.
- [ ] Port 8000 is not publicly exposed.
- [ ] Port 5432 is not publicly exposed.
- [ ] CRUD functionality works on EC2.

**Milestone completion condition:** The application is manually deployed and accessible through Nginx on the EC2 server.

---

## Milestone 8 — GitHub Actions CI, Docker Hub, and Trivy Image Scanning

### Context

Manual testing and deployment are useful for understanding the process, but they become repetitive whenever application code changes.

Continuous Integration (CI) automates checks whenever code is pushed to GitHub.

A CI pipeline can run tests, build a Docker image, scan it for known vulnerabilities, and publish the image to a container registry.

In this milestone, implement the CI portion of the pipeline.

### Objectives

- Organize the GitHub repository.
- Understand Git branching and commits.
- Create a GitHub Actions workflow.
- Run automated tests.
- Build a Docker image.
- Scan the image with Trivy.
- Publish the image to Docker Hub.

### Implementation Process

**1. Review Git fundamentals**

Practice:

```bash
git status
git add .
git commit -m "message"
git push
git pull
git log --oneline
git branch
```

Understand commits, branches, remotes, and merge requests/pull requests.

**2. Review repository hygiene**

Ensure the repository includes:

- `.gitignore`
- `.dockerignore`
- `.env.example`
- `requirements.txt`
- Dockerfile
- Docker Compose configuration
- Tests

Ensure that `.env`, private keys, passwords, and other secrets are excluded.

**3. Understand GitHub Actions**

Learn the purpose of:

- Workflow.
- Event trigger.
- Job.
- Step.
- Runner.
- Action.
- Environment variable.
- Secret.

**4. Create a workflow**

Create:

```text
.github/workflows/ci-cd.yml
```

Start with a CI workflow triggered by pushes and pull requests.

The workflow should:

1. Check out the repository.
2. Set up Python.
3. Install dependencies.
4. Run Pytest.
5. Build the Docker image.

Understand each step and inspect the workflow logs.

**5. Configure Docker Hub**

Create a Docker Hub repository.

Configure the required credentials as GitHub Actions secrets.

Do not place Docker Hub credentials directly in the workflow file.

**6. Publish Docker images**

After tests and image building succeed, authenticate to Docker Hub and publish the image.

Use a commit-SHA tag so that each published image corresponds to a specific code version.

For example:

```text
your-dockerhub-user/taskflow-api:<commit-sha>
```

Avoid relying exclusively on a mutable `latest` tag for production deployments.

**7. Add Trivy image scanning**

Understand what Trivy scans and what vulnerability severity levels mean.

Add a basic Trivy scan to the pipeline.

Review the scan results and understand that a reported vulnerability needs investigation; a scan is not a guarantee that an image is completely secure.

**8. Control publishing and deployment permissions**

Only publish trusted images from the intended branch, such as `main`.

Do not deploy untrusted pull-request code to the production EC2 server.

### Verification Checklist

- [ ] Git repository organized.
- [ ] Secrets excluded from Git.
- [ ] GitHub Actions workflow created.
- [ ] Automated tests run in CI.
- [ ] Docker image builds in CI.
- [ ] Docker Hub authentication works.
- [ ] Image is published successfully.
- [ ] Commit-SHA tagging works.
- [ ] Trivy scan runs.
- [ ] Workflow logs are understood.
- [ ] Untrusted pull requests cannot trigger production deployment.

**Milestone completion condition:** A trusted code push automatically runs tests, builds and scans the Docker image, and publishes it to Docker Hub.

---

## Milestone 9 — Automated EC2 Deployment, Troubleshooting, Documentation, and Cleanup

### Context

The final milestone connects the CI pipeline to the EC2 server.

This is Continuous Deployment (CD): after a trusted application version passes the required checks and is published, the server can retrieve that exact image and update the running application.

The final part of this milestone is to demonstrate that you understand the system, can troubleshoot it, and can explain the architecture to another engineer.

### Objectives

- Automate deployment through SSH.
- Pull the correct Docker image.
- Update Docker Compose.
- Verify deployment health.
- Practice troubleshooting.
- Complete project documentation.
- Review AWS costs and clean up resources.

### Implementation Process

**1. Understand the deployment process**

The intended flow:

```text
GitHub Actions
      |
      v
Tests Pass
      |
      v
Docker Image Built
      |
      v
Trivy Scan
      |
      v
Image Published
      |
      v
SSH to EC2
      |
      v
Pull Image by SHA
      |
      v
Docker Compose Update
      |
      v
Health Check
      |
      v
Deployment Verified
```

**2. Configure deployment secrets**

Configure the required GitHub Secrets for:

- EC2 host.
- SSH username.
- SSH private key.
- Docker Hub credentials if required by the deployment method.

Protect these secrets and never print their values in workflow logs.

**3. Create a deployment script**

Create:

```text
deploy/deploy.sh
```

The script should:

1. Receive or identify the image tag.
2. Pull the correct image.
3. Update the Compose deployment.
4. Start or recreate the application service.
5. Check the application health endpoint.
6. Report deployment success or failure.

Keep the script simple and understandable.

**4. Update the Compose configuration**

Configure the production deployment to use the published Docker image instead of rebuilding the image directly on EC2.

Use the commit-SHA image tag passed from GitHub Actions.

Keep PostgreSQL data in its persistent volume.

**5. Add deployment to GitHub Actions**

Only after the required CI steps succeed, execute the deployment job.

Ensure that production deployment is restricted to the trusted `main` branch.

Use appropriate job dependencies so that deployment cannot run after failed tests or failed required image checks.

**6. Verify the deployment**

After deployment:

- Check the container status.
- Inspect logs.
- Check Nginx status.
- Call the health endpoint.
- Open the application in a browser.
- Create, update, and delete tasks.
- Confirm PostgreSQL data remains available.

**7. Practice troubleshooting**

Understand how to investigate the following issues:

| Problem | What to inspect |
|---|---|
| SSH connection fails | Key permissions, username, Security Group, network |
| Docker container exits | Container logs and startup command |
| API cannot connect to database | Connection string, service name, credentials, network |
| Nginx returns 502 | API container, port mapping, proxy configuration |
| Frontend cannot reach API | Browser console, Nginx routes, API paths |
| Database data disappears | Compose volume configuration |
| GitHub Actions fails | Workflow logs, dependencies, secrets |
| Docker image pull fails | Registry credentials, repository, image tag |
| Deployment health check fails | Container status, application logs, endpoint |

Useful commands:

```bash
docker ps
docker compose ps
docker compose logs
docker logs <container_name>
docker inspect <container_name>

sudo systemctl status nginx
sudo nginx -t
sudo journalctl -u nginx

ss -tulpn
df -h
free -h

curl http://127.0.0.1:8000/health
```

Understand what each command tells you instead of simply running commands until something works.

**8. Document the project**

Create a clear `README.md` containing:

- Project overview.
- Technology stack.
- Architecture diagram.
- Repository structure.
- Local development instructions.
- Environment variable instructions.
- Docker instructions.
- Docker Compose instructions.
- AWS EC2 deployment architecture.
- CI/CD workflow.
- Security considerations.
- Troubleshooting notes.
- Screenshots or a short demonstration.

Include only configuration examples. Never publish actual credentials, private keys, or production environment files.

**9. Review security and operational practices**

Check:

- PostgreSQL is not publicly accessible.
- FastAPI is only exposed through the intended local interface.
- Secrets are not committed to Git.
- Docker images use identifiable tags.
- SSH access is restricted.
- Security Group rules are minimal.
- Application logs can be inspected.
- Database persistence is working.

**10. AWS resource cleanup and cost review**

When the project is no longer needed, stop or terminate resources as appropriate.

Review:

- EC2 instances.
- EBS volumes.
- Snapshots.
- Public IPv4 address charges.
- Other resources created during the project.

Be aware that stopping an EC2 instance does not necessarily eliminate every associated charge. Check the current AWS billing details and clean up resources you no longer need.

### Verification Checklist

- [ ] GitHub Actions deploys through SSH.
- [ ] EC2 pulls the correct SHA-tagged image.
- [ ] Docker Compose updates the application.
- [ ] Health check verifies deployment.
- [ ] Application works after automated deployment.
- [ ] PostgreSQL data persists.
- [ ] Troubleshooting commands practiced.
- [ ] README completed.
- [ ] Architecture documented.
- [ ] Security review completed.
- [ ] AWS resource cleanup completed.
- [ ] Final cost review completed.

**Milestone completion condition:** A trusted GitHub push can automatically test, build, scan, publish, and deploy the application to EC2. The project is documented, tested, and cleaned up.

---

# Final Repository Structure

The intended repository structure is:

```text
task-management-aws/
│
├── backend/
│   ├── __init__.py
│   ├── main.py
│   └── database.py
│
├── frontend/
│   ├── index.html
│   ├── style.css
│   └── script.js
│
├── tests/
│   └── test_tasks.py
│
├── deploy/
│   ├── deploy.sh
│   └── nginx.conf
│
├── .github/
│   └── workflows/
│       └── ci-cd.yml
│
├── Dockerfile
├── docker-compose.yml
├── .dockerignore
├── .gitignore
├── requirements.txt
├── .env.example
└── README.md
```

This is the target structure, not a requirement to move working files immediately. Verify the current repository layout before changing Docker build contexts, file paths, or Compose configuration.

---

# Explicitly Out of Scope

To keep this project focused and achievable, do not add:

- Kubernetes or Amazon EKS.
- Terraform or other infrastructure-as-code tools.
- Amazon RDS.
- React or another frontend framework.
- Microservices.
- Redis.
- Application Load Balancers.
- Complex monitoring stacks.
- SQLAlchemy or Alembic.
- Multi-server deployment.
- Advanced deployment orchestration.

These technologies can be explored in separate projects later. They are not necessary to demonstrate the core DevOps workflow here.

---

# How We Will Work Through Each Milestone

Use the same learning process throughout the project:

1. **Understand:** Explain the concepts, why they matter, and how they fit into the architecture.
2. **Implement:** Work through the actual commands, code, configuration, and project files.
3. **Test:** Verify the result with practical checks.
4. **Troubleshoot:** Understand errors and learn how to diagnose them.
5. **Complete:** Confirm the milestone's checklist before moving forward.

Do not skip verification just because a command appears to work.

We will work on one milestone at a time. Each milestone should be completed before beginning the next.

# Current Project Progress

Based on the work completed so far:

- [x] FastAPI backend created.
- [x] PostgreSQL connection implemented with Psycopg 3.
- [x] CRUD endpoints implemented.
- [x] API manually tested.
- [x] Docker image built and tested.
- [x] Docker Compose configured.
- [x] PostgreSQL persistence tested.
- [ ] **Milestone 1:** Complete the HTML/CSS/JavaScript frontend and connect it to the API.
- [ ] Milestone 2: Backend reliability and automated tests.
- [ ] Milestone 3: Docker fundamentals and containerization review.
- [ ] Milestone 4: Docker Compose networking and persistence review.
- [ ] Milestone 5: AWS preparation and cost awareness.
- [ ] Milestone 6: EC2, Ubuntu, Linux, and Docker setup.
- [ ] Milestone 7: Manual EC2 deployment and Nginx.
- [ ] Milestone 8: GitHub Actions, Docker Hub, and Trivy.
- [ ] Milestone 9: Automated deployment, troubleshooting, documentation, and cleanup.

## Final Objective

At the end of these nine milestones, you should have:

- A working task management application.
- A FastAPI backend connected to PostgreSQL.
- A functional HTML/CSS/JavaScript frontend.
- A Dockerized application.
- A Docker Compose deployment with persistent storage.
- An AWS EC2 Ubuntu server hosting the application.
- Nginx serving the frontend and forwarding API requests.
- Automated tests through GitHub Actions.
- Docker images published to Docker Hub.
- Basic vulnerability scanning through Trivy.
- Automated deployment to EC2 through SSH.
- A documented, demonstrable DevOps portfolio project.

The priority is not to build the most complicated architecture. It is to understand every component, implement it correctly, verify it, and be able to explain why it exists.