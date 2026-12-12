# 🚀 TaskFlow — Full-Stack DevOps on AWS

<p align="center">
  <strong>From Git push to Kubernetes deployment — automated with CI/CD.</strong>
</p>

<p align="center">
  A full-stack task management application demonstrating containerization, Infrastructure as Code, Kubernetes orchestration, automated testing, vulnerability scanning, and cloud deployment on AWS.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white" alt="Python">
  <img src="https://img.shields.io/badge/FastAPI-Backend-009688?logo=fastapi&logoColor=white" alt="FastAPI">
  <img src="https://img.shields.io/badge/React-Frontend-61DAFB?logo=react&logoColor=white" alt="React">
  <img src="https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white" alt="PostgreSQL">
  <img src="https://img.shields.io/badge/Docker-Containerization-2496ED?logo=docker&logoColor=white" alt="Docker">
  <img src="https://img.shields.io/badge/Kubernetes-k3s-326CE5?logo=kubernetes&logoColor=white" alt="Kubernetes">
  <img src="https://img.shields.io/badge/Terraform-IaC-7B42BC?logo=terraform&logoColor=white" alt="Terraform">
  <img src="https://img.shields.io/badge/AWS-EC2%20%7C%20ECR%20%7C%20IAM-FF9900?logo=amazonaws&logoColor=white" alt="AWS">
  <img src="https://img.shields.io/badge/GitHub%20Actions-CI%2FCD-2088FF?logo=githubactions&logoColor=white" alt="GitHub Actions">
  <img src="https://img.shields.io/badge/Trivy-Security%20Scanning-1904DA?logo=trivy&logoColor=white" alt="Trivy">
  <img src="https://img.shields.io/badge/License-MIT-green.svg" alt="MIT License">
</p>

<p align="center">
  <a href="#-overview">Overview</a> ·
  <a href="#-architecture">Architecture</a> ·
  <a href="#-showcase">Showcase</a> ·
  <a href="#-local-development">Local Development</a> ·
  <a href="#-aws-infrastructure">AWS</a> ·
  <a href="#-cicd-pipeline">CI/CD</a> ·
  <a href="#-engineering-decisions">Engineering Decisions</a>
</p>

---

## 🚀 Overview

**TaskFlow** is a full-stack task management application deployed on AWS using Kubernetes.

The project demonstrates how application code moves from local development to a cloud-hosted environment through a repeatable DevOps workflow.

It combines a React frontend, FastAPI backend, and PostgreSQL database with Docker, Terraform, Amazon ECR, k3s, and GitHub Actions.

The goal is to demonstrate more than simply deploying an application: it is to build and understand the infrastructure and automation behind a reliable application delivery workflow.

### Key capabilities

| Area | Implementation |
|---|---|
| Frontend | React + Vite |
| Backend | FastAPI + Python 3.12 |
| Database | PostgreSQL 16 |
| API testing | pytest |
| Containerization | Multi-stage Docker builds |
| Local development | Docker Compose |
| Infrastructure as Code | Terraform |
| Cloud infrastructure | AWS EC2, ECR, IAM, Elastic IP |
| Container orchestration | Kubernetes using k3s |
| Persistent storage | Kubernetes StatefulSet + PVC |
| CI/CD | GitHub Actions |
| Image security | Trivy vulnerability scanning |
| Container registry | Amazon ECR |

## 🏗️ Architecture

The architecture separates the application delivery pipeline from the runtime infrastructure.

Developers push changes to GitHub. GitHub Actions tests the application, builds container images, scans them for vulnerabilities, and publishes approved images to Amazon ECR. The deployment workflow updates the Kubernetes workloads running on EC2.

At runtime, Nginx serves the React frontend and reverse-proxies API requests to FastAPI. The backend communicates with PostgreSQL through an internal Kubernetes Service.

![TaskFlow Architecture](docs/image/taskflow-architecture.png)

### Application request flow

1. A user accesses the application through the EC2 Elastic IP.
2. The Kubernetes LoadBalancer Service routes traffic to the frontend.
3. Nginx serves the React application.
4. API requests are reverse-proxied to the FastAPI backend.
5. FastAPI processes requests and communicates with PostgreSQL.
6. PostgreSQL stores task data in persistent storage.

### Component responsibilities

| Component | Responsibility |
|---|---|
| React + Vite | User interface and task management |
| Nginx | Static file serving and API reverse proxy |
| FastAPI | REST API and application logic |
| PostgreSQL | Persistent task storage |
| Kubernetes | Container orchestration and service discovery |
| k3s | Lightweight Kubernetes distribution |
| Terraform | AWS infrastructure provisioning |
| Amazon ECR | Container image storage |
| GitHub Actions | Automated build, test, scan, and deployment workflow |
| Trivy | Container vulnerability scanning |

## 🖥️ Showcase

### 1. Application running on AWS

The application is accessible through the EC2 Elastic IP.

![TaskFlow running on AWS](docs/image/website_access_from_aws_eip.png)

### 2. Kubernetes workloads

The frontend, backend, and PostgreSQL workloads run inside the k3s cluster on EC2.

![TaskFlow Kubernetes workloads](docs/image/container_running_in_k3s_in_aws.png)

### 3. CI/CD pipeline

GitHub Actions automates application testing, image building, vulnerability scanning, and image publishing. The deployment workflow updates the Kubernetes workloads after the preceding stages succeed.

<!-- Add your GitHub Actions pipeline screenshot here -->
<!-- Example: docs/image/github-actions-pipeline.png -->

## ⚡ Local Development

Run TaskFlow locally using Docker Compose.

### Prerequisites

- Git
- Docker Desktop
- Docker Compose

### 1. Clone the repository

```powershell
git clone https://github.com/Aagaman-kc/Cloud-Based-Application-Deployment-on-AWS.git

cd Cloud-Based-Application-Deployment-on-AWS
```

### 2. Configure environment variables

```powershell
Copy-Item .env.example .env
```

Update `.env` with your local database configuration:

```env
POSTGRES_USER=postgres
POSTGRES_PASSWORD=taskflow_dev_password
POSTGRES_DB=taskdb
```

### 3. Start the application

```powershell
docker compose up -d --build
```

Check the running containers:

```powershell
docker compose ps
```

### 4. Access the application

| Service | URL |
|---|---|
| TaskFlow frontend | http://localhost:8080/ |
| API documentation | http://localhost:8080/docs |
| Health endpoint | http://localhost:8080/health |

### 5. Stop the application

```powershell
docker compose down
```

To also remove the local database volume:

```powershell
docker compose down -v
```

**Warning:** The `-v` option deletes the database volume and its local data.

## ☁️ AWS Infrastructure

TaskFlow uses Terraform to provision the infrastructure required to host the application.

### Infrastructure resources

| AWS resource | Purpose |
|---|---|
| EC2 | Hosts the k3s Kubernetes cluster |
| Elastic IP | Provides a stable public IP address |
| Security Group | Controls inbound and outbound network traffic |
| Amazon ECR | Stores backend and frontend images |
| IAM CI user | Allows GitHub Actions to publish images |
| IAM EC2 role | Allows the EC2 instance to pull images from ECR |
| Instance Profile | Attaches the IAM role to EC2 |
| EC2 Key Pair | Enables SSH access |

### AWS configuration

| Setting | Configuration |
|---|---|
| Region | `ap-southeast-2` — Sydney |
| Operating system | Ubuntu 22.04 LTS |
| Instance type | `t3.small` |
| Root storage | 20 GiB gp3 |
| Kubernetes | k3s |
| Cluster topology | Single-node |
| Container registry | Amazon ECR |

### Provisioning infrastructure

```powershell
cd infra/terraform

terraform init
terraform validate
terraform plan
terraform apply
```

Retrieve the infrastructure outputs:

```powershell
terraform output -raw ec2_public_ip
terraform output -raw ecr_backend_url
terraform output -raw ecr_frontend_url
```

Treat Terraform state and credential outputs as sensitive. Never commit Terraform state files, private keys, or AWS credentials to Git.

### Kubernetes deployment

After provisioning EC2, install k3s and configure `kubectl` on the instance.

```bash
curl -sfL https://get.k3s.io | \
  INSTALL_K3S_EXEC="--disable traefik --write-kubeconfig-mode 644" sh -
```

Apply the Kubernetes manifests and configure the database Secret and ECR image-pull Secret before deploying the application.

The Kubernetes manifests are organized under `k8s/`:

```text
k8s/
├── namespace.yaml
├── postgres/
│   ├── secret.yaml.example
│   ├── service.yaml
│   └── statefulset.yaml
├── backend/
│   ├── deployment.yaml
│   └── service.yaml
└── frontend/
    ├── deployment.yaml
    └── service.yaml
```

Verify the workloads:

```bash
kubectl get pods,svc,pvc -n taskflow
```

Once the frontend Service is available, access the application through:

```text
http://<EC2-ELASTIC-IP>/
```

### Infrastructure cleanup

When the demonstration is complete:

```powershell
cd infra/terraform

terraform destroy
```

Back up any database data you need before destroying the infrastructure. The PostgreSQL PVC uses node-local storage, so destroying the EC2 instance can destroy the database data as well.

## 🔄 CI/CD Pipeline

TaskFlow uses GitHub Actions to automate application delivery.

### Pipeline stages

| Stage | Responsibility |
|---|---|
| Test | Runs pytest against a PostgreSQL service container |
| Build | Builds backend and frontend Docker images |
| Security scan | Scans images using Trivy |
| Push | Publishes approved images to Amazon ECR |
| Deploy | Updates Kubernetes Deployments on EC2 |
| Verification | Checks rollout status and application health |

### Testing

The test workflow uses an isolated PostgreSQL test database rather than the development database.

The automated test suite contains 12 tests covering application endpoints, CRUD operations, and request validation.

### Image versioning

Container images are tagged with the Git commit SHA:

```text
taskflow-backend:<commit-sha>
taskflow-frontend:<commit-sha>
```

This provides traceability between a deployed image and its source-code revision.

### Vulnerability scanning

Trivy scans both application images before they are published.

The configured policy:

- Scans for CRITICAL vulnerabilities.
- Uses `ignore-unfixed: true`.
- Fails the pipeline when a matching vulnerability violates the configured policy.
- Uses a pinned action commit SHA.

This helps prevent images with known, fixable critical vulnerabilities from progressing through the pipeline.

## 🔐 Security Considerations

Security is incorporated into both the infrastructure and application delivery workflow.

- IAM permissions separate image publishing from image pulling.
- EC2 uses an IAM instance role for ECR access.
- Kubernetes Secrets hold database credentials.
- GitHub Secrets hold sensitive CI/CD credentials.
- Trivy scans container images before publishing.
- Deployment images use commit-based tags for traceability.
- Terraform state and private keys must remain outside source control.

The AWS Builder ID environment has account-level restrictions, so the project uses k3s on EC2 instead of EKS. Static AWS credentials are used for CI authentication where the account does not permit the intended OIDC configuration.

## 🧠 Engineering Decisions

| Decision | Reason |
|---|---|
| FastAPI | Lightweight Python API framework with automatic API documentation |
| PostgreSQL | Relational database with persistent storage |
| Docker Compose | Reproducible local development environment |
| Multi-stage Docker builds | Separates build dependencies from runtime images |
| Terraform | Repeatable infrastructure provisioning |
| k3s instead of EKS | Supports Kubernetes deployment within AWS account restrictions |
| Amazon ECR | Managed container image registry |
| GitHub Actions | Automates testing and application delivery |
| Trivy | Adds vulnerability scanning to the image pipeline |
| Kubernetes StatefulSet | Manages the PostgreSQL workload and persistent volume |

## ⚠️ Limitations

TaskFlow is an engineering demonstration rather than a highly available production platform.

| Area | Current implementation | Potential improvement |
|---|---|---|
| Kubernetes | Single-node k3s | Multi-node or managed Kubernetes |
| Database | PostgreSQL with node-local PVC | Managed database and backup strategy |
| Availability | Single EC2 instance | High-availability architecture |
| CI authentication | Static IAM credentials | GitHub Actions OIDC |
| Networking | Public HTTP endpoint | HTTPS and domain-based routing |
| Secrets | Kubernetes Secrets | Managed secret storage and encryption |
| Deployment | Kubernetes rolling updates | Advanced rollout strategies |
| Observability | Health and rollout verification | Centralized metrics, logs, and alerting |

## 📁 Repository Structure

```text
Cloud-Based-Application-Deployment-on-AWS/
│
├── backend/
│   ├── main.py
│   ├── requirements.txt
│   └── tests/
│
├── frontend/
│   ├── src/
│   ├── public/
│   ├── Dockerfile
│   └── nginx.conf
│
├── k8s/
│   ├── namespace.yaml
│   ├── postgres/
│   ├── backend/
│   └── frontend/
│
├── infra/
│   └── terraform/
│
├── .github/
│   └── workflows/
│       └── ci-cd.yml
│
├── docs/
│   └── image/
│
├── docker-compose.yml
├── .env.example
├── .gitignore
└── README.md
```

## 🎯 What This Project Demonstrates

Through TaskFlow, I explored and implemented:

- Building a full-stack application with React, FastAPI, and PostgreSQL.
- Containerizing frontend and backend services with Docker.
- Running multi-container applications using Docker Compose.
- Provisioning AWS infrastructure with Terraform.
- Deploying and managing Kubernetes workloads using k3s.
- Managing application configuration, Secrets, and persistent volumes.
- Building automated CI/CD workflows with GitHub Actions.
- Scanning container images for vulnerabilities with Trivy.
- Deploying versioned container images from Amazon ECR.
- Troubleshooting cloud infrastructure and account-level AWS restrictions.

The central objective is to understand the complete application delivery lifecycle — from source code to a running application in the cloud.

---

## 📄 License

This project is licensed under the MIT License. See [LICENSE](LICENSE) for details.

<p align="center">
  <strong>TaskFlow</strong>
  <br>
  Build. Test. Ship. Repeat.
  <br><br>
  Built with a focus on DevOps, Kubernetes, AWS, and Cloud Infrastructure.
</p>