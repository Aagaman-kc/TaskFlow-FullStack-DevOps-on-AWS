# ============================================================
# TASKFLOW — FINAL PROJECT PLAN V3
# ============================================================
#
# Project: TaskFlow — Full-Stack Application with CI/CD
# Architecture: Docker + Terraform + AWS EC2 + k3s
# Region: ap-southeast-2
# Document: plan.md
#
# PURPOSE
# Build, test, containerize, deploy, and automate a full-stack
# application using modern DevOps and cloud infrastructure tools.
#
# This document defines the architecture, milestones, implementation
# tasks, verification gates, security decisions, and final objectives.
#
# IMPORTANT ENGINEERING RULE:
# Understand → Design → Implement → Review → Test → Troubleshoot → Verify.
#
# One milestone at a time. Do not skip verification gates.
# The developer writes the implementation; code is reviewed before execution.
#
# ============================================================
# 0. PROJECT OVERVIEW
# ============================================================
#
# TaskFlow is a full-stack task management application.
#
# Frontend:
# - React
# - Vite
# - Nginx
#
# Backend:
# - Python
# - FastAPI
# - Psycopg 3
#
# Database:
# - PostgreSQL
#
# Local development:
# - Docker
# - Docker Compose
# - pytest
#
# Cloud infrastructure:
# - AWS EC2
# - Amazon ECR
# - IAM
# - Elastic IP
# - Terraform
#
# Container orchestration:
# - k3s (single-node Kubernetes)
# - Kubernetes Deployments
# - Kubernetes Services
# - StatefulSet
# - PersistentVolumeClaim
#
# CI/CD:
# - GitHub Actions
# - Trivy
# - SSH deployment
#
# AWS constraints:
# - Region: ap-southeast-2
# - EKS unavailable due to account SCP restrictions.
# - GitHub OIDC / IAM OIDC provider unavailable.
# - ec2:DescribeImages is blocked by account SCP.
# - Budget target: approximately $20/month.
#
# Revised architecture:
# - Run k3s on one EC2 t3.small instance.
# - Use Terraform to provision AWS resources.
# - Use ECR to store frontend and backend images.
# - Use GitHub Actions for CI and CD.
# - Use static IAM access keys for GitHub-to-AWS authentication.
# - Use SSH for GitHub Actions deployment to EC2.
# - Use an EC2 instance profile for ECR image pulls.
# - Use k3s ServiceLB to expose the frontend.
#
# This is a learning and demonstration environment.
# It is not a highly available or production-ready platform.
#
# ============================================================
# 1. PROJECT OBJECTIVES
# ============================================================
#
# 1. Develop a full-stack React + FastAPI + PostgreSQL application.
# 2. Run the complete application locally using Docker Compose.
# 3. Implement automated backend testing using pytest.
# 4. Provision AWS infrastructure using Terraform.
# 5. Install and configure k3s on an EC2 instance.
# 6. Deploy frontend, backend, and PostgreSQL to Kubernetes.
# 7. Store Docker images in Amazon ECR.
# 8. Build a GitHub Actions CI pipeline.
# 9. Build a GitHub Actions CD pipeline.
# 10. Scan Docker images using Trivy.
# 11. Document architecture, security decisions, and limitations.
# 12. Demonstrate an automated deployment from GitHub to AWS.
#
# Final application URL:
#
# http://<EC2_ELASTIC_IP>/
#
# ============================================================
# 2. TARGET ARCHITECTURE
# ============================================================
#
# DEVELOPER
#    |
#    v
# GITHUB REPOSITORY
#    |
#    v
# GITHUB ACTIONS
#    |
#    +-----------------------------------+
#    |                                   |
#    v                                   v
# CI PIPELINE                        CD PIPELINE
#    |                                   |
#    v                                   v
# Run pytest                        SSH into EC2
#    |                                   |
#    v                                   v
# Build Docker images               Refresh ECR pull secret
#    |                                   |
#    v                                   v
# Trivy security scan               Update Kubernetes images
#    |                                   |
#    v                                   v
# Push images to ECR                Wait for rollout
#                                        |
#                                        v
#                                    Health check
#
# AWS ECR
#    |
#    v
# EC2 t3.small
#    |
#    v
# k3s single-node cluster
#    |
#    +--------------------------------------------+
#    |                                            |
#    v                                            v
# Frontend Service                            Backend Service
# LoadBalancer                                ClusterIP
#    |                                            |
#    v                                            v
# Frontend Pods (Nginx)                       Backend Pods
#    |                                            |
#    | /tasks, /health, /docs                     |
#    +--------------------->----------------------+
#                                                 |
#                                                 v
#                                        PostgreSQL Service
#                                                 |
#                                                 v
#                                        PostgreSQL StatefulSet
#                                                 |
#                                                 v
#                                        PersistentVolumeClaim
#                                        local-path storage
#
# Network flow:
#
# Internet
#    |
#    v
# EC2 Elastic IP
#    |
#    v
# k3s ServiceLB — port 80
#    |
#    v
# Frontend Nginx
#    |
#    +---- React static files
#    |
#    +---- /tasks --------------> backend:8000
#    |
#    +---- /health -------------> backend:8000
#    |
#    +---- /docs ---------------> backend:8000
#                                      |
#                                      v
#                                  PostgreSQL
#
# Architecture rules:
# - Only the frontend is externally exposed.
# - Backend uses an internal ClusterIP Service.
# - PostgreSQL uses an internal Service.
# - PostgreSQL port 5432 is not publicly exposed.
# - Backend port 8000 is not publicly exposed.
# - Nginx handles frontend and API routing.
#
# ============================================================
# 3. TECHNOLOGY STACK
# ============================================================
#
# Frontend:
# - React
# - Vite
# - Nginx
#
# Backend:
# - FastAPI
# - Psycopg 3
# - Python
#
# Database:
# - PostgreSQL
#
# Local development:
# - Docker
# - Docker Compose
# - pytest
#
# Infrastructure:
# - Terraform
# - AWS EC2
# - AWS ECR
# - AWS IAM
# - Elastic IP
#
# Orchestration:
# - k3s
# - Kubernetes
# - StatefulSet
# - PersistentVolumeClaim
# - Services
#
# CI/CD:
# - GitHub Actions
# - Trivy
# - SSH
#
# ============================================================
# 4. ARCHITECTURE DECISION RECORD
# ============================================================
#
# ADR-0001: Use k3s instead of EKS.
#
# Context:
# The original architecture planned to use EKS, GitHub OIDC,
# IRSA, and an Application Load Balancer.
#
# AWS account restrictions prevent the required EKS and OIDC
# infrastructure from being provisioned.
#
# Decision:
# - Use k3s on one EC2 instance.
# - Use static IAM access keys for GitHub Actions.
# - Use SSH for deployment.
# - Use an EC2 instance profile for ECR image pulls.
# - Use k3s ServiceLB instead of an AWS Load Balancer.
#
# SSH access decision:
# - Security group allows inbound SSH port 22 from 0.0.0.0/0.
# - GitHub-hosted runners have dynamic outbound IP addresses.
# - SSH key-based authentication is required.
# - PasswordAuthentication must be disabled.
# - Consider fail2ban as additional protection.
# - This is a documented demonstration-environment trade-off.
#
# Production alternative:
# - AWS Systems Manager Session Manager, or
# - A self-hosted runner with a static egress IP.
#
# Consequences:
# - No managed Kubernetes control plane.
# - Single-node cluster; no high availability.
# - Static credentials require secure storage and rotation.
# - SSH is internet-accessible.
# - PostgreSQL local-path storage is node-local.
# - No automated database backup system.
# - This architecture is not production-ready.
#
# Store the full decision in:
#
# docs/adr/ADR-0001.md
#
# ============================================================
# 5. PROJECT SCOPE
# ============================================================
#
# INCLUDED:
# - React frontend
# - FastAPI backend
# - PostgreSQL
# - Dockerfiles
# - Docker Compose
# - pytest
# - Terraform
# - AWS EC2
# - AWS ECR
# - IAM
# - Elastic IP
# - k3s
# - Kubernetes Deployments
# - Kubernetes Services
# - StatefulSet
# - PersistentVolumeClaim
# - GitHub Actions
# - Trivy
# - SSH deployment
# - Nginx reverse proxy
#
# EXCLUDED:
# - EKS
# - ALB
# - IRSA
# - GitHub OIDC
# - RDS
# - Redis
# - Secrets Manager integration
# - External Secrets Operator
# - NetworkPolicies
# - HPA
# - PDB
# - ArgoCD
# - Prometheus
# - Grafana
# - Service mesh
# - Multi-region deployment
# - Jenkins
# - Terraform Cloud
#
# KNOWN LIMITATIONS:
# - Single-node Kubernetes.
# - No high availability.
# - PostgreSQL storage is node-local.
# - No automated database backups.
# - No automated secret rotation.
# - Static IAM access keys are used.
# - SSH is exposed to the internet for hosted-runner compatibility.
# - No observability stack.
# - No production disaster recovery.
#
# ============================================================
# 6. REPOSITORY STRUCTURE
# ============================================================
#
# TaskFlow/
# |
# +-- frontend/
# |   +-- src/
# |   +-- Dockerfile
# |   +-- nginx.conf
# |
# +-- backend/
# |   +-- app/
# |   +-- Dockerfile
# |   +-- requirements.txt
# |
# +-- tests/
# |   +-- conftest.py
# |   +-- test_tasks.py
# |
# +-- infra/
# |   +-- terraform/
# |       +-- main.tf
# |       +-- variables.tf
# |       +-- outputs.tf
# |       +-- terraform.tfvars.example
# |
# +-- k8s/
# |   +-- namespace.yaml
# |   +-- postgres/
# |   |   +-- service.yaml
# |   |   +-- statefulset.yaml
# |   +-- backend/
# |   |   +-- deployment.yaml
# |   |   +-- service.yaml
# |   +-- frontend/
# |       +-- deployment.yaml
# |       +-- service.yaml
# |
# +-- .github/
# |   +-- workflows/
# |       +-- ci-cd.yml
# |
# +-- deploy/
# |   +-- install-k3s.sh
# |   +-- up.sh
# |   +-- down.sh
# |
# +-- docs/
# |   +-- adr/
# |       +-- ADR-0001.md
# |
# +-- docker-compose.yml
# +-- .gitignore
# +-- README.md
# +-- plan.md
#
# ============================================================
# MILESTONE 1 — BACKEND TESTING AND RELIABILITY
# ============================================================
#
# OBJECTIVE:
# Verify backend functionality and ensure automated tests use
# an isolated test database without modifying development data.
#
# 1.1 Verify the existing application
#
# [ ] Inspect the FastAPI application entry point.
# [ ] Verify the actual API routes.
# [ ] Verify the database connection implementation.
# [ ] Verify the actual database schema.
# [ ] Verify health endpoint behavior.
# [ ] Verify Docker Compose service configuration.
#
# 1.2 Configure test database
#
# [ ] Install pytest.
# [ ] Install httpx.
# [ ] Install Psycopg 3.
# [ ] Create taskdb_test if it does not exist.
# [ ] Verify test database connection.
# [ ] Ensure tests do not use the development database.
# [ ] Ensure DATABASE_URL is configured before app import
#     if the application reads it during import.
# [ ] Ensure the test database schema is initialized using
#     the project's actual schema or migration mechanism.
#
# Test database:
# taskdb_test
#
# Development database:
# taskdb
#
# These databases must remain separate.
#
# 1.3 Implement and verify tests
#
# [ ] Health endpoint returns expected response.
# [ ] Create task works.
# [ ] List tasks works.
# [ ] Retrieve existing task works.
# [ ] Retrieve missing task returns 404.
# [ ] Invalid input returns 422.
# [ ] Update task works.
# [ ] Update missing task returns 404.
# [ ] Delete task works.
# [ ] Delete missing task returns 404.
# [ ] Database connections close correctly.
# [ ] Test records are isolated.
#
# 1.4 Test commands
#
# Run from the repository root:
#
# pytest -v tests/test_tasks.py::test_health
# pytest -v
#
# Verify containers:
#
# docker compose ps
# docker compose logs backend
# docker compose logs db
#
# Verify database isolation:
# - Check development database records before tests.
# - Run tests.
# - Check development database records after tests.
# - Confirm no development records were changed or deleted.
#
# 1.5 Completion gate
#
# [ ] All tests pass against the current working tree.
# [ ] Test database is isolated.
# [ ] Development database remains unchanged.
# [ ] Actual API contract is covered.
# [ ] Docker Compose still works.
# [ ] Existing records persist.
#
# IMPORTANT:
# Earlier notes reported 12/12 tests passing.
# Re-verify this result before marking M1 complete.
#
# Do not proceed until this milestone is verified.
#
# ============================================================
# MILESTONE 2 — AWS FOUNDATION AND TERRAFORM
# ============================================================
#
# OBJECTIVE:
# Provision AWS infrastructure using Terraform.
#
# Resources:
# - EC2 t3.small
# - ECR backend repository
# - ECR frontend repository
# - IAM CI user
# - IAM policy for ECR push
# - EC2 IAM role
# - EC2 instance profile
# - SSH key pair
# - Security group
# - Elastic IP
#
# ------------------------------------------------------------
# 2.1 Verify prerequisites
# ------------------------------------------------------------
#
# [ ] Verify AWS CLI installation.
# [ ] Verify Terraform installation.
# [ ] Verify Docker installation.
# [ ] Verify SSH installation.
# [ ] Verify AWS identity.
# [ ] Verify AWS region.
#
# Commands:
#
# aws --version
# terraform --version
# docker --version
# ssh -V
# aws sts get-caller-identity
# aws configure get region
#
# Required region:
# ap-southeast-2
#
# Generate an SSH key pair if one does not already exist:
#
# ssh-keygen -t ed25519 \
#   -f ~/.ssh/taskflow-key \
#   -C "taskflow-ci"
#
# [ ] Keep the private key secure.
# [ ] Never commit the private key.
# [ ] Verify the public key exists.
#
# ------------------------------------------------------------
# 2.2 Configure AWS budget notifications
# ------------------------------------------------------------
#
# [ ] Create an AWS Budget.
# [ ] Set notification thresholds.
# [ ] Use approximately $15 as an early warning threshold.
# [ ] Monitor actual spending in Cost Explorer.
#
# IMPORTANT:
# AWS Budgets are alerts, not guaranteed spending caps.
# They do not automatically prevent charges.
#
# ------------------------------------------------------------
# 2.3 Prepare Terraform configuration
# ------------------------------------------------------------
#
# Create:
#
# infra/terraform/main.tf
# infra/terraform/variables.tf
# infra/terraform/outputs.tf
#
# Required variables:
#
# - region
# - project
# - instance_type
# - ubuntu_ami
# - ssh_public_key
# - admin_cidr
#
# Planned values:
#
# region = ap-southeast-2
# project = taskflow
# instance_type = t3.small
#
# AMI REQUIREMENT:
#
# ec2:DescribeImages is blocked by the AWS account SCP.
#
# Therefore:
# - Do not use data "aws_ami".
# - Obtain the Ubuntu 22.04 LTS AMI ID manually from AWS Console.
# - Verify the AMI belongs to ap-southeast-2.
# - Verify the intended CPU architecture.
# - Hardcode the verified AMI ID in Terraform variables.
# - Update the AMI manually when changing region or Ubuntu version.
#
# Example variable:
#
# ubuntu_ami = "ami-<verified-real-id>"
#
# Do not leave the placeholder in the final configuration.
#
# ------------------------------------------------------------
# 2.4 Define Terraform infrastructure
# ------------------------------------------------------------
#
# AWS provider:
# - Use ap-southeast-2.
# - Define required Terraform and provider versions.
#
# ECR:
# - taskflow-backend repository.
# - taskflow-frontend repository.
# - Enable image scanning on push.
#
# IAM CI user:
# - ECR authorization token permission.
# - ECR image upload permissions.
# - Restrict repository actions to required repositories
#   where practical.
#
# EC2 IAM role:
# - EC2 assume-role trust policy.
# - ECR image pull permissions.
# - Use least privilege where practical.
#
# Instance profile:
# - Attach EC2 IAM role.
#
# SSH key pair:
# - Use generated public key.
#
# Security group:
# - TCP port 80 from 0.0.0.0/0.
# - TCP port 22 from 0.0.0.0/0.
# - Required outbound access.
#
# SSH SECURITY DECISION:
# SSH port 22 is open to 0.0.0.0/0 to support GitHub-hosted
# runners with dynamic IP addresses.
#
# Key-only authentication is required.
# PasswordAuthentication must be disabled.
# Consider fail2ban as additional protection.
#
# This exposure must be documented as a security trade-off.
#
# EC2:
# - Ubuntu 22.04 LTS.
# - Instance type t3.small.
# - EBS root volume.
# - EC2 instance profile attached.
#
# Elastic IP:
# - Allocate an Elastic IP.
# - Associate it with EC2.
#
# TERRAFORM STATE WARNING:
#
# Terraform state can contain sensitive information, including
# generated IAM access key secrets.
#
# Sensitive outputs only hide values from normal display.
# They do not encrypt Terraform state.
#
# [ ] Never commit terraform.tfstate.
# [ ] Never commit terraform.tfstate.backup.
# [ ] Protect state files and saved plans.
# [ ] Restrict access to state.
# [ ] Use encrypted storage if remote state is introduced.
#
# ------------------------------------------------------------
# 2.5 Define Terraform outputs
# ------------------------------------------------------------
#
# Required outputs:
#
# - ecr_backend_url
# - ecr_frontend_url
# - ec2_public_ip
# - ci_access_key_id (sensitive)
# - ci_secret_access_key (sensitive)
#
# Protect all sensitive values.
#
# ------------------------------------------------------------
# 2.6 Validate and deploy Terraform
# ------------------------------------------------------------
#
# Run from infra/terraform:
#
# terraform fmt
# terraform init
# terraform validate
# terraform plan -out=tfplan
#
# Review:
# - AWS region.
# - AMI ID.
# - Instance type.
# - ECR repositories.
# - IAM permissions.
# - Security group.
# - Elastic IP.
# - EBS volume.
# - Estimated cost.
#
# Only apply after reviewing the plan:
#
# terraform apply tfplan
#
# ------------------------------------------------------------
# 2.7 Verify AWS infrastructure
# ------------------------------------------------------------
#
# [ ] EC2 instance is running.
# [ ] ECR repositories exist.
# [ ] IAM CI user exists.
# [ ] EC2 instance profile is attached.
# [ ] Elastic IP is associated.
# [ ] SSH access works.
#
# Verify ECR:
#
# aws ecr describe-repositories --region ap-southeast-2
#
# Verify EC2:
#
# aws ec2 describe-instances --region ap-southeast-2
#
# Verify SSH:
#
# ssh -i ~/.ssh/taskflow-key \
#   ubuntu@<EC2_PUBLIC_IP> \
#   'uname -a'
#
# Verify Terraform outputs:
#
# terraform output ecr_backend_url
# terraform output ecr_frontend_url
# terraform output ec2_public_ip
#
# ------------------------------------------------------------
# 2.8 Configure GitHub Secrets
# ------------------------------------------------------------
#
# GitHub repository:
# Settings → Secrets and variables → Actions
#
# Required secrets:
#
# AWS_REGION
# AWS_ACCESS_KEY_ID
# AWS_SECRET_ACCESS_KEY
# ECR_BACKEND_REPO
# ECR_FRONTEND_REPO
# EC2_HOST
# EC2_SSH_PRIVATE_KEY
# EC2_USER
#
# EC2_USER:
# ubuntu
#
# Authentication:
# - Use static IAM access keys.
# - Do not use role-to-assume or OIDC templates.
# - Keep secrets out of source code and workflow logs.
#
# ------------------------------------------------------------
# 2.9 Milestone 2 completion gate
# ------------------------------------------------------------
#
# [ ] AWS CLI works.
# [ ] AWS identity verified.
# [ ] Correct region configured.
# [ ] Budget notifications configured.
# [ ] SSH key generated.
# [ ] AMI manually verified and hardcoded.
# [ ] No aws_ami data source used.
# [ ] Terraform initialized.
# [ ] Terraform validation passes.
# [ ] Terraform plan reviewed.
# [ ] EC2 created.
# [ ] ECR repositories created.
# [ ] IAM resources created.
# [ ] Instance profile attached.
# [ ] Elastic IP associated.
# [ ] SSH works.
# [ ] GitHub Secrets configured.
# [ ] Terraform state protected.
# [ ] No credentials committed.
#
# ============================================================
# MILESTONE 3 — K3S INSTALLATION ON EC2
# ============================================================
#
# OBJECTIVE:
# Install a single-node k3s cluster on the EC2 instance.
#
# 3.1 Connect to EC2
#
# [ ] SSH into EC2.
# [ ] Verify Ubuntu version.
# [ ] Verify available CPU and memory.
# [ ] Verify disk space.
# [ ] Update system packages.
#
# 3.2 Install k3s
#
# Install k3s with Traefik disabled:
#
# curl -sfL https://get.k3s.io | \
#   INSTALL_K3S_EXEC="--disable traefik" sh -
#
# Keep k3s ServiceLB enabled.
#
# 3.3 Configure kubectl access
#
# [ ] Verify k3s service.
# [ ] Configure kubeconfig access.
# [ ] Verify kubectl commands.
#
# 3.4 Verify cluster
#
# Commands:
#
# sudo k3s kubectl get nodes -o wide
# sudo k3s kubectl get pods -A
# sudo k3s kubectl get storageclass
#
# Expected:
# - One Kubernetes node.
# - Node status Ready.
# - local-path StorageClass available.
# - Traefik disabled.
# - ServiceLB available.
#
# 3.5 Resource planning
#
# Instance:
# t3.small — 2 vCPU, 2 GiB RAM.
#
# Resource budget is limited.
#
# Expected workloads:
# - k3s system components.
# - PostgreSQL.
# - Two backend pods.
# - Two frontend pods.
#
# Monitor actual resource use.
#
# If pods become Pending or OOMKilled:
# - Inspect kubectl describe pod.
# - Inspect node memory and CPU.
# - Inspect pod requests and limits.
# - Reduce backend replicas to 1.
# - Reduce frontend replicas to 1.
#
# Initial deployment must not assume that two replicas
# will fit under every workload condition.
#
# Do not add unnecessary system components or monitoring
# workloads to this small instance.
#
# 3.6 Completion gate
#
# [ ] k3s installed.
# [ ] Node Ready.
# [ ] local-path StorageClass available.
# [ ] Traefik disabled.
# [ ] ServiceLB enabled.
# [ ] CPU and memory capacity reviewed.
# [ ] kubectl access verified.
#
# ============================================================
# MILESTONE 4 — KUBERNETES MANIFESTS AND DEPLOYMENT
# ============================================================
#
# OBJECTIVE:
# Deploy PostgreSQL, FastAPI, and React to k3s.
#
# ------------------------------------------------------------
# 4.1 Create namespace
# ------------------------------------------------------------
#
# File:
# k8s/namespace.yaml
#
# Namespace:
# taskflow
#
# ------------------------------------------------------------
# 4.2 Deploy PostgreSQL
# ------------------------------------------------------------
#
# Files:
#
# k8s/postgres/service.yaml
# k8s/postgres/statefulset.yaml
#
# Kubernetes Secret:
# - db-credentials
#
# Required values:
# - POSTGRES_USER
# - POSTGRES_PASSWORD
# - POSTGRES_DB
# - DATABASE_URL
#
# Do not commit populated Secret manifests.
#
# Service:
# - Name: postgres.
# - Type: Headless.
# - Port: 5432.
#
# StatefulSet:
# - Name: postgres.
# - One replica.
# - PostgreSQL 16 image.
# - PersistentVolumeClaim template.
# - Readiness probe using pg_isready.
#
# Storage:
# - StorageClass: local-path.
# - Access mode: ReadWriteOnce.
# - Initial claim size: 5Gi.
#
# IMPORTANT:
# local-path storage is node-local.
# It is not high-availability storage.
# It does not protect against EC2 or EBS loss.
#
# Do not delete the PVC during routine application cleanup.
#
# ------------------------------------------------------------
# 4.3 Deploy backend
# ------------------------------------------------------------
#
# Files:
#
# k8s/backend/deployment.yaml
# k8s/backend/service.yaml
#
# Deployment:
# - Name: backend.
# - Initial replicas: 2, subject to node capacity.
# - Image from ECR.
# - Container port: 8000.
# - imagePullSecrets: ecr-registry.
# - DATABASE_URL from db-credentials Secret.
# - Readiness probe: /health.
# - Liveness probe: /health.
#
# If resource pressure causes Pending or OOMKilled pods:
# reduce backend replicas to 1.
#
# Service:
# - Name: backend.
# - Type: ClusterIP.
# - Port: 8000.
# - Target port: 8000.
#
# Backend must not be publicly exposed.
#
# ------------------------------------------------------------
# 4.4 Deploy frontend
# ------------------------------------------------------------
#
# Files:
#
# k8s/frontend/deployment.yaml
# k8s/frontend/service.yaml
#
# Deployment:
# - Name: frontend.
# - Initial replicas: 2, subject to node capacity.
# - Image from ECR.
# - Container port: 80.
# - imagePullSecrets: ecr-registry.
#
# If resource pressure causes Pending or OOMKilled pods:
# reduce frontend replicas to 1.
#
# Service:
# - Name: frontend.
# - Type: LoadBalancer.
# - Port: 80.
# - Target port: 80.
#
# k3s ServiceLB exposes the frontend through the EC2 node.
# The service is reached through the EC2 Elastic IP.
#
# If the Elastic IP is released or disassociated, the stable
# external address is lost.
#
# ------------------------------------------------------------
# 4.5 Configure Nginx reverse proxy
# ------------------------------------------------------------
#
# File:
# frontend/nginx.conf
#
# IMPORTANT DOCKER COMPOSE VS KUBERNETES DIFFERENCE:
#
# The current local Docker Compose configuration may use:
#
# proxy_pass http://app:8000;
#
# The Kubernetes backend Service is named:
#
# backend
#
# Therefore, the Kubernetes Nginx configuration must use:
#
# proxy_pass http://backend:8000;
#
# Update every applicable proxy_pass directive for:
# - /tasks
# - /health
# - /docs
#
# Verify the actual Nginx location blocks and trailing-slash
# behavior before changing the configuration.
#
# Do not assume Docker Compose and Kubernetes service names
# are interchangeable.
#
# Nginx must:
# - Serve the React production build.
# - Proxy API requests to the backend Service.
# - Preserve the intended API paths.
# - Support frontend route fallback as required by React.
#
# Verify the built frontend image contains the correct
# Kubernetes Nginx configuration.
#
# ------------------------------------------------------------
# 4.6 Build and push bootstrap images
# ------------------------------------------------------------
#
# [ ] Build backend image.
# [ ] Build frontend image.
# [ ] Authenticate Docker to ECR.
# [ ] Tag images with bootstrap.
# [ ] Push backend image.
# [ ] Push frontend image.
# [ ] Verify both images exist in ECR.
#
# Use the actual repository URLs from Terraform outputs.
#
# ------------------------------------------------------------
# 4.7 Create ECR imagePullSecret and apply manifests
# ------------------------------------------------------------
#
# ECR AUTHENTICATION WARNING:
#
# ECR authorization tokens expire after 12 hours.
#
# The Kubernetes imagePullSecret named ecr-registry must be
# refreshed before any deployment or image pull that occurs
# after the token has expired.
#
# Do not treat the initial bootstrap token as permanent.
#
# Before applying or updating workloads:
# [ ] Check when the ECR token was last refreshed.
# [ ] Obtain a fresh ECR login password.
# [ ] Re-create or update ecr-registry.
# [ ] Verify the Secret exists in the taskflow namespace.
#
# Deployment order:
#
# 1. Namespace.
# 2. PostgreSQL credentials Secret.
# 3. PostgreSQL Service.
# 4. PostgreSQL StatefulSet.
# 5. Wait for PostgreSQL readiness.
# 6. Refresh/create ecr-registry.
# 7. Backend Deployment and Service.
# 8. Frontend Deployment and Service.
#
# Apply actual manifests after reviewing them.
#
# Use secure temporary handling for database credentials.
# Remove temporary secret material after applying.
#
# ------------------------------------------------------------
# 4.8 Verify Kubernetes deployment
# ------------------------------------------------------------
#
# Commands:
#
# sudo k3s kubectl -n taskflow get pods -o wide
# sudo k3s kubectl -n taskflow get services
# sudo k3s kubectl -n taskflow get pvc
# sudo k3s kubectl -n taskflow get events
#
# Inspect resource use:
#
# sudo k3s kubectl top nodes
# sudo k3s kubectl top pods -n taskflow
#
# If metrics are unavailable, use node and container metrics
# available from the system rather than assuming top works.
#
# Verify:
# - PostgreSQL pod Ready.
# - PostgreSQL PVC Bound.
# - Backend pods Ready.
# - Frontend pods Ready.
# - Frontend Service available.
# - Backend Service internal.
# - PostgreSQL Service internal.
#
# ------------------------------------------------------------
# 4.9 End-to-end application verification
# ------------------------------------------------------------
#
# Browser:
#
# http://<EC2_ELASTIC_IP>/
# http://<EC2_ELASTIC_IP>/health
# http://<EC2_ELASTIC_IP>/docs
#
# Verify:
# [ ] React UI loads.
# [ ] Nginx serves static assets.
# [ ] /health reaches FastAPI.
# [ ] /docs reaches FastAPI Swagger UI.
# [ ] Create task works.
# [ ] List tasks works.
# [ ] Update task works.
# [ ] Delete task works.
# [ ] Data persists after PostgreSQL pod restart.
#
# ------------------------------------------------------------
# 4.10 Milestone 4 completion gate
# ------------------------------------------------------------
#
# [ ] Namespace exists.
# [ ] PostgreSQL pod Ready.
# [ ] PVC Bound.
# [ ] PostgreSQL data persists after pod restart.
# [ ] Backend Deployment Ready.
# [ ] Frontend Deployment Ready.
# [ ] Frontend LoadBalancer Service works.
# [ ] Nginx uses backend:8000 in Kubernetes.
# [ ] React UI reachable through Elastic IP.
# [ ] API routes work through Nginx.
# [ ] Swagger docs reachable.
# [ ] CRUD works end-to-end.
# [ ] Backend is not publicly exposed.
# [ ] PostgreSQL is not publicly exposed.
# [ ] Resource usage is acceptable.
# [ ] ECR token refresh procedure verified.
#
# ============================================================
# MILESTONE 5 — GITHUB ACTIONS CI
# ============================================================
#
# OBJECTIVE:
# Automate testing, Docker image builds, security scanning,
# and ECR publishing.
#
# File:
#
# .github/workflows/ci-cd.yml
#
# ------------------------------------------------------------
# 5.1 Configure workflow triggers
# ------------------------------------------------------------
#
# Pull requests:
# - Run automated tests.
#
# Push to main:
# - Run tests.
# - Build images.
# - Scan images.
# - Push images to ECR.
#
# Image tags:
# - Use github.sha.
# - Avoid relying only on mutable latest tags.
#
# ------------------------------------------------------------
# 5.2 Create test job
# ------------------------------------------------------------
#
# Runner:
# ubuntu-latest
#
# PostgreSQL service:
# - Image: postgres:16-alpine.
# - Database: taskdb_test.
# - User: postgres.
# - Password: test.
#
# Steps:
#
# [ ] Checkout repository.
# [ ] Set up Python.
# [ ] Install backend requirements.
# [ ] Install test dependencies if required.
# [ ] Wait for PostgreSQL readiness.
# [ ] Configure test DATABASE_URL.
# [ ] Initialize test schema using the actual project mechanism.
# [ ] Run pytest -v.
#
# IMPORTANT:
# CI tests must use the temporary PostgreSQL service.
# Never run CI tests against the cloud or development database.
#
# ------------------------------------------------------------
# 5.3 Create build and push job
# ------------------------------------------------------------
#
# This job runs only after the test job succeeds.
#
# Steps:
#
# [ ] Checkout repository.
# [ ] Configure AWS credentials.
# [ ] Authenticate Docker to ECR.
# [ ] Build backend image.
# [ ] Build frontend image.
# [ ] Tag images with github.sha.
# [ ] Scan backend image with Trivy.
# [ ] Scan frontend image with Trivy.
# [ ] Fail on CRITICAL vulnerabilities according to policy.
# [ ] Push both images to ECR.
#
# AWS authentication:
#
# Use:
# aws-actions/configure-aws-credentials@v4
#
# Configure using:
# - aws-access-key-id
# - aws-secret-access-key
# - aws-region
#
# Do not use:
# - role-to-assume
# - GitHub OIDC
#
# The current architecture uses static IAM access keys.
#
# ------------------------------------------------------------
# 5.4 Trivy security scanning
# ------------------------------------------------------------
#
# Scan both frontend and backend images.
#
# Requirements:
# - Fail the workflow on CRITICAL vulnerabilities according
#   to the chosen scan policy.
# - Review vulnerability reports.
# - Use a verified immutable action commit SHA.
# - Pin aquasecurity/trivy-action to a real 40-character SHA.
#
# IMPORTANT:
# Never use a fabricated or placeholder SHA.
# Verify the selected SHA from the official action repository.
# Do not rely on an unverified version copied from an old plan.
#
# ------------------------------------------------------------
# 5.5 Verify CI pipeline
# ------------------------------------------------------------
#
# [ ] Pull request triggers test job.
# [ ] PostgreSQL service becomes healthy.
# [ ] Tests pass.
# [ ] Failed tests block image publishing.
# [ ] Push to main triggers image build.
# [ ] Backend image builds.
# [ ] Frontend image builds.
# [ ] Trivy scans both images.
# [ ] Critical findings fail according to policy.
# [ ] ECR receives SHA-tagged images.
# [ ] No credentials appear in logs.
#
# ------------------------------------------------------------
# 5.6 Milestone 5 completion gate
# ------------------------------------------------------------
#
# [ ] Workflow syntax valid.
# [ ] CI test job passes.
# [ ] Image build job passes.
# [ ] Trivy scans complete.
# [ ] ECR publishing succeeds.
# [ ] Image tags match GitHub commit SHA.
# [ ] No secrets committed or exposed.
#
# ============================================================
# MILESTONE 6 — GITHUB ACTIONS CD
# ============================================================
#
# OBJECTIVE:
# Automatically deploy new images to the k3s cluster after CI.
#
# Deployment flow:
#
# Git push
#    |
#    v
# CI tests
#    |
#    v
# Build images
#    |
#    v
# Trivy scan
#    |
#    v
# Push to ECR
#    |
#    v
# SSH into EC2
#    |
#    v
# Refresh ECR imagePullSecret
#    |
#    v
# Update Kubernetes images
#    |
#    v
# Wait for rollouts
#    |
#    v
# Health check
#
# ------------------------------------------------------------
# 6.1 Configure SSH in GitHub Actions
# ------------------------------------------------------------
#
# Required steps:
#
# [ ] Create ~/.ssh directory.
# [ ] Write EC2_SSH_PRIVATE_KEY to a protected private-key file.
# [ ] Set private-key file permissions to 600.
# [ ] Add EC2 host key to known_hosts.
# [ ] Verify SSH connection.
#
# Example operational sequence:
#
# mkdir -p ~/.ssh
# chmod 700 ~/.ssh
# printf '%s\n' "$EC2_SSH_PRIVATE_KEY" > ~/.ssh/id_ed25519
# chmod 600 ~/.ssh/id_ed25519
# ssh-keyscan -H "$EC2_HOST" >> ~/.ssh/known_hosts
#
# Use GitHub Secrets in the actual workflow.
# Do not print private-key contents.
#
# ------------------------------------------------------------
# 6.2 Refresh ECR imagePullSecret
# ------------------------------------------------------------
#
# ECR authorization tokens expire after 12 hours.
#
# Before each deployment:
# [ ] Authenticate AWS CLI.
# [ ] Obtain a fresh ECR login password.
# [ ] Update ecr-registry in the taskflow namespace.
# [ ] Verify the Secret update succeeded.
#
# Refreshing the secret is mandatory.
# Do not assume an old imagePullSecret will continue working.
#
# ------------------------------------------------------------
# 6.3 Update Kubernetes images
# ------------------------------------------------------------
#
# Update backend image:
#
# kubectl set image deployment/backend \
#   backend=<ECR_BACKEND_REPO>:<GITHUB_SHA> \
#   -n taskflow
#
# Update frontend image:
#
# kubectl set image deployment/frontend \
#   frontend=<ECR_FRONTEND_REPO>:<GITHUB_SHA> \
#   -n taskflow
#
# Use the actual container names from the Deployments.
#
# ------------------------------------------------------------
# 6.4 Verify rollout
# ------------------------------------------------------------
#
# Backend:
#
# kubectl rollout status deployment/backend \
#   -n taskflow --timeout=300s
#
# Frontend:
#
# kubectl rollout status deployment/frontend \
#   -n taskflow --timeout=300s
#
# Verify running images:
#
# kubectl get deployments -n taskflow
# kubectl get pods -n taskflow
#
# ------------------------------------------------------------
# 6.5 Health check
# ------------------------------------------------------------
#
# Run an external health check:
#
# curl -f http://<EC2_ELASTIC_IP>/health
#
# Verify the frontend:
#
# http://<EC2_ELASTIC_IP>/
#
# Confirm the newly deployed change is visible.
#
# ------------------------------------------------------------
# 6.6 CD security requirements
# ------------------------------------------------------------
#
# - Never echo private keys.
# - Never print AWS secrets.
# - Use GitHub Secrets.
# - Verify SSH host identity.
# - Refresh ECR credentials before deployment.
# - Deploy only after CI succeeds.
# - Use SHA-based image tags.
# - Keep backend and PostgreSQL private.
#
# ------------------------------------------------------------
# 6.7 Milestone 6 completion gate
# ------------------------------------------------------------
#
# [ ] CI succeeds before CD starts.
# [ ] SSH connection succeeds.
# [ ] SSH host verification works.
# [ ] ECR credentials refresh successfully.
# [ ] Backend image updates.
# [ ] Frontend image updates.
# [ ] Backend rollout succeeds.
# [ ] Frontend rollout succeeds.
# [ ] Running pods use the new SHA.
# [ ] External health check succeeds.
# [ ] New application change is visible.
# [ ] Failed CI prevents deployment.
#
# ============================================================
# MILESTONE 7 — DOCUMENTATION, LIFECYCLE AND CLEANUP
# ============================================================
#
# OBJECTIVE:
# Document the completed architecture and provide safe,
# tested deployment and cleanup procedures.
#
# ------------------------------------------------------------
# 7.1 Create deploy/up.sh
# ------------------------------------------------------------
#
# Create the script only after the manual deployment process
# has been completed and verified.
#
# It should:
# - Verify AWS identity.
# - Verify AWS region.
# - Verify Terraform outputs.
# - Verify EC2 connectivity.
# - Verify k3s health.
# - Refresh ECR imagePullSecret.
# - Apply Kubernetes manifests.
# - Wait for workloads.
# - Verify application health.
#
# Do not automate unverified steps.
#
# ------------------------------------------------------------
# 7.2 Create deploy/down.sh
# ------------------------------------------------------------
#
# Cleanup must separate application shutdown from infrastructure
# destruction.
#
# A. Application workload cleanup:
#
# - Stop or scale down frontend workloads when required.
# - Stop or scale down backend workloads when required.
# - Handle PostgreSQL deliberately.
# - Preserve PostgreSQL PVC by default.
# - Preserve database data by default.
#
# B. AWS infrastructure destruction:
#
# Before Terraform destroy:
#
# [ ] Decide whether PostgreSQL data must be retained.
# [ ] Export the database if the data is needed.
# [ ] Verify the export is readable.
# [ ] Confirm where the export is stored.
# [ ] Review Terraform destroy plan.
# [ ] Confirm which EBS volumes will be deleted.
# [ ] Confirm EIP cleanup.
# [ ] Confirm ECR retention requirements.
# [ ] Confirm IAM resource cleanup.
#
# IMPORTANT:
# Terraform destroy can delete the EC2 instance and its root
# EBS volume. PostgreSQL local-path PVC data on that volume
# may be permanently lost.
#
# Export database data before destroying infrastructure
# if it must be retained.
#
# NEVER delete PostgreSQL PVC or database data as part of
# routine application cleanup.
#
# NEVER run:
#
# docker compose down -v
#
# unless intentionally deleting local Docker database volumes.
#
# ------------------------------------------------------------
# 7.3 Verify cleanup
# ------------------------------------------------------------
#
# After infrastructure destruction, inspect:
#
# - EC2 instances.
# - EBS volumes.
# - Elastic IP addresses.
# - ECR repositories and stored images.
# - IAM users, access keys, roles, and instance profiles.
# - Security groups.
#
# Verify that no unintended billable resources remain.
#
# Do not assume Terraform destroy removed every resource.
# Check AWS resources directly.
#
# ------------------------------------------------------------
# 7.4 README requirements
# ------------------------------------------------------------
#
# README.md must include:
#
# [ ] Project overview.
# [ ] Technology stack.
# [ ] Architecture diagram.
# [ ] Local Docker Compose setup.
# [ ] pytest instructions.
# [ ] Test database isolation explanation.
# [ ] Terraform setup.
# [ ] AWS infrastructure description.
# [ ] k3s installation steps.
# [ ] Kubernetes deployment instructions.
# [ ] Frontend and backend routing.
# [ ] PostgreSQL persistence explanation.
# [ ] CI pipeline diagram.
# [ ] CD pipeline diagram.
# [ ] ECR image workflow.
# [ ] Trivy security scanning.
# [ ] GitHub Secrets configuration.
# [ ] SSH deployment explanation.
# [ ] ADR-0001 link.
# [ ] Security trade-offs.
# [ ] Cost considerations.
# [ ] Cleanup instructions.
# [ ] Known limitations.
# [ ] Screenshots of deployed application.
#
# ------------------------------------------------------------
# 7.5 Required limitations in README
# ------------------------------------------------------------
#
# Explicitly document:
#
# - Single-node k3s cluster.
# - No Kubernetes high availability.
# - PostgreSQL local-path storage is node-local.
# - No automated database backup.
# - Static IAM access keys are used.
# - SSH port 22 is open to 0.0.0.0/0 for GitHub-hosted runners.
# - Key-only SSH authentication is required.
# - No automated key rotation.
# - ECR image pull tokens expire after 12 hours.
# - No observability stack.
# - No disaster recovery design.
# - Not production-ready.
#
# ------------------------------------------------------------
# 7.6 Milestone 7 completion gate
# ------------------------------------------------------------
#
# [ ] README complete.
# [ ] ADR-0001 included.
# [ ] Architecture diagram matches implementation.
# [ ] up.sh tested.
# [ ] down.sh tested safely.
# [ ] Database export procedure documented.
# [ ] PVC protection verified.
# [ ] Terraform cleanup reviewed.
# [ ] No secret files committed.
# [ ] Known limitations documented honestly.
# [ ] AWS resource cleanup verified.
#
# ============================================================
# 8. COST MANAGEMENT
# ============================================================
#
# Planned resources:
#
# - EC2 t3.small.
# - EBS root volume.
# - ECR image storage.
# - Elastic IP.
#
# Cost depends on current AWS pricing, region, usage duration,
# storage, and resource configuration.
#
# Cost-management actions:
#
# [ ] Configure AWS Budget notifications.
# [ ] Review Cost Explorer regularly.
# [ ] Stop EC2 when not working.
# [ ] Understand EBS charges while EC2 is stopped.
# [ ] Check Elastic IP charges and association.
# [ ] Check ECR image storage costs.
# [ ] Review resources before and after Terraform destroy.
# [ ] Remove unused resources.
#
# Do not assume:
# - A budget notification is a spending cap.
# - Stopping EC2 removes all AWS charges.
# - Terraform destroy automatically removes every resource.
#
# ============================================================
# 9. SECURITY REQUIREMENTS
# ============================================================
#
# IAM:
# - Use least-privilege permissions.
# - Store CI access keys in GitHub Secrets.
# - Rotate access keys periodically.
# - Protect Terraform state.
# - Never commit credentials.
#
# SSH:
# - Port 22 open to 0.0.0.0/0 for hosted-runner compatibility.
# - Key-based authentication only.
# - PasswordAuthentication disabled.
# - Verify host identity.
# - Consider fail2ban.
# - Document the exposure and production alternatives.
#
# Kubernetes:
# - Backend must remain internal.
# - PostgreSQL must remain internal.
# - Do not commit populated Kubernetes Secrets.
# - Refresh ECR pull credentials before expiration.
# - Do not expose Kubernetes API publicly.
#
# Docker:
# - Scan images with Trivy.
# - Use SHA-based tags.
# - Pin third-party GitHub Actions to verified immutable SHAs.
#
# Database:
# - Use generated credentials.
# - Preserve PVC during routine cleanup.
# - Export data before destructive infrastructure cleanup.
# - Document the absence of automated backups.
#
# ============================================================
# 10. ENGINEERING EXECUTION METHOD
# ============================================================
#
# For every milestone:
#
# UNDERSTAND
#     |
#     v
# DESIGN
#     |
#     v
# IMPLEMENT
#     |
#     v
# REVIEW
#     |
#     v
# TEST
#     |
#     v
# TROUBLESHOOT
#     |
#     v
# VERIFY
#
# Working rules:
#
# 1. One milestone at a time.
# 2. Do not skip verification gates.
# 3. Understand each file before implementing it.
# 4. Write implementation code and review it before execution.
# 5. Review Terraform plans before applying infrastructure.
# 6. Inspect Kubernetes events when workloads fail.
# 7. Verify application behavior after every deployment.
# 8. Never delete database data during routine cleanup.
# 9. Do not assume a command succeeded without checking.
# 10. Document important architecture decisions.
#
# ============================================================
# 11. FINAL DEFINITION OF DONE
# ============================================================
#
# LOCAL DEVELOPMENT:
#
# [ ] Docker Compose starts required services.
# [ ] Frontend is reachable locally.
# [ ] Backend health endpoint works.
# [ ] PostgreSQL persists data.
# [ ] Frontend can communicate with backend.
#
# TESTING:
#
# [ ] pytest -v passes.
# [ ] Test database is isolated.
# [ ] Development database remains unchanged.
# [ ] API behavior is covered.
#
# INFRASTRUCTURE:
#
# [ ] Terraform provisions AWS resources.
# [ ] EC2 runs in ap-southeast-2.
# [ ] ECR repositories exist.
# [ ] IAM permissions are reviewed.
# [ ] Elastic IP is associated.
# [ ] Terraform state is protected.
#
# KUBERNETES:
#
# [ ] k3s node is Ready.
# [ ] PostgreSQL StatefulSet is Ready.
# [ ] PostgreSQL PVC is Bound.
# [ ] Backend Deployment is Ready.
# [ ] Frontend Deployment is Ready.
# [ ] Frontend Service is externally reachable.
# [ ] Backend and PostgreSQL remain internal.
# [ ] Application CRUD works end-to-end.
#
# CI:
#
# [ ] Pull requests run tests.
# [ ] Main branch builds images.
# [ ] Trivy scans images.
# [ ] ECR receives SHA-tagged images.
# [ ] Failed tests block publishing.
#
# CD:
#
# [ ] GitHub Actions connects through SSH.
# [ ] SSH host verification works.
# [ ] ECR pull secret refresh works.
# [ ] Kubernetes Deployments update successfully.
# [ ] Rollouts complete.
# [ ] Health check passes.
# [ ] New changes are visible in the application.
#
# SECURITY:
#
# [ ] No credentials committed.
# [ ] Terraform state protected.
# [ ] Trivy action pinned to verified SHA.
# [ ] SSH key-only authentication enabled.
# [ ] SSH exposure documented.
# [ ] Backend and PostgreSQL are not publicly exposed.
# [ ] ECR token expiration understood.
# [ ] Kubernetes Secrets handled securely.
#
# DOCUMENTATION:
#
# [ ] README complete.
# [ ] ADR-0001 included.
# [ ] Architecture diagram accurate.
# [ ] Limitations documented honestly.
# [ ] Cleanup process documented.
# [ ] Database export procedure documented.
#
# COST:
#
# [ ] AWS resources reviewed.
# [ ] Unused billable resources removed.
# [ ] Budget notifications monitored.
#
# ============================================================
# 12. CURRENT EXECUTION POSITION
# ============================================================
#
# CURRENT PRIORITY:
#
# Re-verify MILESTONE 1 against the actual current repository.
#
# Do not assume the previously reported 12/12 tests are still
# passing until they have been run and verified.
#
# If M1 passes:
#
# NEXT:
# MILESTONE 2 — AWS FOUNDATION AND TERRAFORM.
#
# First task:
# M2.1 — Verify AWS CLI, Terraform, AWS identity, and region.
#
# Then:
# M2.2 — Configure AWS Budget notifications.
#
# Then:
# M2.3 — Generate SSH key and prepare Terraform configuration.
#
# Before terraform apply:
# - Verify the real Ubuntu AMI ID.
# - Confirm no aws_ami data source is used.
# - Review IAM permissions.
# - Review SSH security group exposure.
# - Review Terraform state handling.
# - Review estimated AWS costs.
# - Review the complete Terraform plan.
#
# Do not advance to M3 until M2 is verified.
#
# ============================================================
# END OF TASKFLOW — FINAL PLAN V3
# ============================================================