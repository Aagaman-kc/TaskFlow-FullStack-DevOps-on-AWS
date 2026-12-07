

# TaskFlow — End-to-End DevOps Engineering Project

> **React · FastAPI · PostgreSQL · Docker · Terraform · Amazon EKS · GitHub Actions**

| Project | Details |
|---|---|
| Type | End-to-end DevOps and Cloud Engineering |
| Frontend | React + Vite + Nginx |
| Backend | Python + FastAPI |
| Database | PostgreSQL + Psycopg 3 |
| Local environment | Docker + Docker Compose |
| Container registry | Amazon ECR |
| Infrastructure as Code | Terraform |
| Kubernetes | Amazon EKS |
| Cluster provisioning | eksctl |
| CI/CD | GitHub Actions |
| Cloud authentication | GitHub OIDC |
| Workload authentication | IRSA |
| Ingress | AWS Load Balancer Controller + ALB |
| Security scanning | Trivy |
| Automated testing | pytest |
| Execution plan | 7 milestones |

**Status:** In Progress  
**Current milestone:** 1 — Backend Testing and Reliability

**Engineering principle:** Understand → Design → Implement → Review → Test → Troubleshoot → Verify.

---

# 1. Project Objective

## 1.1 What are we building?

TaskFlow is an existing task-management application that will be transformed into a containerized, cloud-deployed application running on Amazon EKS.

The application consists of three components:

- **React:** User interface for managing tasks.
- **FastAPI:** REST API and application logic.
- **PostgreSQL:** Persistent application database.

The objective is to demonstrate the complete engineering lifecycle:

1. Develop and test an application.
2. Containerize its components.
3. Provision cloud infrastructure.
4. Deploy workloads using Kubernetes.
5. Automate testing and image publishing.
6. Implement secure cloud authentication.
7. Automate application deployment.
8. Verify application behavior and infrastructure lifecycle.
9. Document engineering decisions, limitations, and costs.

The final result should demonstrate practical understanding of application delivery, cloud infrastructure, container orchestration, security, and operational reliability.

## 1.2 Target architecture

```text
                       DEVELOPER
                           |
                           v
                    GitHub Repository
                           |
                           v
                    GitHub Actions
                           |
                    GitHub OIDC
                           |
                           v
                       AWS IAM
                           |
             +-------------+-------------+
             |                           |
             v                           v
        CI PIPELINE                 CD PIPELINE
             |                           |
        Run pytest                 Authenticate to AWS
             |                           |
        Build images               Connect to EKS
             |                           |
        Trivy scans                Update Deployments
             |                           |
        Push to ECR                Verify rollouts
             |                           |
             +-------------+-------------+
                           |
                           v
                       Amazon ECR
                           |
                           v
                       Amazon EKS
                           |
                     Kubernetes
                           |
                     AWS ALB
                           |
                           v
                    Frontend Service
                           |
                     Nginx Reverse Proxy
                           |
                           v
                    Backend Service
                           |
                      FastAPI Pods
                           |
                           v
                    PostgreSQL Service
                           |
                    PostgreSQL StatefulSet
                           |
                           v
                     EBS Persistent Volume
```

## 1.3 Application request flow

1. Browser sends a request to the AWS Application Load Balancer.
2. ALB forwards traffic to the frontend Kubernetes Service.
3. Nginx serves the React application.
4. React sends API requests to the application origin.
5. Nginx reverse-proxies API requests to the internal FastAPI Service.
6. FastAPI processes the request.
7. FastAPI communicates with PostgreSQL.
8. PostgreSQL reads or writes persistent data.
9. The response returns through FastAPI, Nginx, and ALB.

**Architecture decision:** ALB routes application traffic to the frontend. Nginx handles internal API proxying. FastAPI and PostgreSQL remain internal services.

There will be no duplicate ALB API routing rules unless the architecture is deliberately changed.

---

# 2. Architecture and Technology Decisions

## 2.1 Technology responsibilities

| Technology | Engineering responsibility |
|---|---|
| Docker | Package application components |
| Docker Compose | Local multi-container orchestration |
| pytest | Backend testing and regression verification |
| GitHub Actions | Automated CI/CD |
| Terraform | AWS infrastructure and IAM |
| eksctl | EKS cluster provisioning |
| EKS | Managed Kubernetes platform |
| ECR | Container image storage |
| GitHub OIDC | Secure CI/CD authentication |
| IRSA | AWS permissions for Kubernetes workloads |
| AWS Load Balancer Controller | Kubernetes-to-AWS load balancing integration |
| ALB | Public application entry point |
| EBS CSI driver | Persistent EBS volume provisioning |
| Nginx | Frontend serving and API reverse proxy |
| PostgreSQL | Persistent application data |
| Kubernetes YAML | Workload and networking configuration |
| Trivy | Container vulnerability scanning |

## 2.2 Terraform versus eksctl

This project deliberately separates infrastructure responsibilities.

**Terraform manages:**

Before EKS:
- Backend ECR repository.
- Frontend ECR repository.
- GitHub OIDC identity provider.
- GitHub Actions IAM role and policies.

After EKS:
- EKS OIDC provider registration.
- AWS Load Balancer Controller IAM role.
- EBS CSI driver IAM role.
- Associated IAM policies and trust relationships.

**eksctl manages:**
- EKS cluster provisioning.
- Managed node groups.
- Cluster lifecycle.

This avoids turning the project into a full custom EKS infrastructure module while still demonstrating meaningful Terraform and IAM experience.

## 2.3 GitHub OIDC versus EKS OIDC

These are separate identity integrations.

| Property | GitHub OIDC | EKS OIDC |
|---|---|---|
| Identity source | GitHub Actions | Kubernetes ServiceAccounts |
| Purpose | CI/CD authentication | Workload authentication |
| AWS integration | GitHub IAM role | IRSA IAM roles |
| Used by | Deployment workflow | ALB Controller and EBS CSI driver |

**GitHub OIDC** removes the need for permanent AWS access keys in GitHub.

**EKS OIDC** enables Kubernetes workloads to obtain temporary AWS credentials through IRSA.

## 2.4 IRSA requirements

IRSA associates a Kubernetes ServiceAccount with an IAM role.

We need separate roles for:

**AWS Load Balancer Controller**
- Discover AWS resources.
- Manage ALBs and related infrastructure.
- Perform the AWS operations required by the controller.

**EBS CSI driver**
- Provision EBS volumes.
- Attach and detach volumes.
- Manage persistent storage lifecycle.

Each role must use the correct OIDC issuer, audience, namespace, ServiceAccount, and least-privilege IAM policy.

---

# 3. Current Project State

## 3.1 Completed

The following work already exists and should not be unnecessarily repeated.

- [x] React + Vite frontend.
- [x] FastAPI backend.
- [x] PostgreSQL database.
- [x] Psycopg 3 integration.
- [x] CRUD functionality.
- [x] Frontend Dockerfile.
- [x] Backend Dockerfile.
- [x] Docker Compose with three services.
- [x] Internal Docker networking.
- [x] Health checks.
- [x] PostgreSQL named volume.
- [x] Database persistence verification.
- [x] Nginx frontend and API reverse proxy.

## 3.2 Remaining local application work

- [ ] Complete backend pytest suite.
- [ ] Create isolated `taskdb_test`.
- [ ] Verify database isolation.
- [ ] Review database connection lifecycle.
- [ ] Implement appropriate Pydantic validation.
- [ ] Verify all CRUD operations.
- [ ] Reconfirm Docker Compose functionality.

**Data safety:** Never use `docker compose down -v` during routine verification. It can delete the existing PostgreSQL volume and development data.

Never commit real credentials. Rotate any credential that has been exposed.

---

# 4. Scope and Constraints

## 4.1 Included

The project intentionally focuses on:

- Docker and Docker Compose.
- FastAPI testing with pytest.
- Terraform-managed AWS resources.
- eksctl-managed EKS.
- Kubernetes Deployments, Services, StatefulSet, PVC and Ingress.
- Amazon ECR.
- GitHub Actions CI/CD.
- GitHub OIDC.
- IRSA.
- AWS Load Balancer Controller.
- EBS CSI driver.
- ALB.
- Trivy.
- Nginx reverse proxy.

## 4.2 Excluded

The following are outside the project scope:

- ArgoCD or Flux.
- Prometheus or Grafana.
- Loki or distributed tracing.
- Helm-managed application manifests.
- Terraform-managed EKS cluster modules.
- RDS or Aurora.
- Redis or ElastiCache.
- External Secrets Operator.
- AWS Secrets Manager integration.
- NetworkPolicies.
- HPA.
- PodDisruptionBudgets.
- Istio or Linkerd.
- Multi-environment deployments.
- Jenkins.
- Ansible.
- Terraform Cloud.
- Multi-region architecture.

**Scope rule:** Do not introduce additional infrastructure merely because it is commonly used in production.

The objective is to complete one coherent, technically defensible project.

## 4.3 Known limitations

The final README must explicitly acknowledge:

- No full observability stack.
- Single PostgreSQL instance.
- No automated database backup and restore.
- No automated secret rotation.
- Single AWS region.
- Kubernetes Secrets used for this learning project.
- No production-grade disaster recovery.
- No guarantee of production availability or high availability.

The project must not be described as production-ready.

---

# 5. Target Repository Structure

Preserve existing application files and introduce the following organization incrementally.

```text
TaskFlow/
│
├── frontend/
│   ├── src/
│   ├── public/
│   ├── Dockerfile
│   ├── nginx.conf
│   └── package.json
│
├── backend/
│   ├── main.py
│   ├── requirements.txt
│   └── Dockerfile
│
├── tests/
│   ├── conftest.py
│   └── test_tasks.py
│
├── infra/
│   └── terraform/
│       ├── bootstrap/
│       │   ├── main.tf
│       │   ├── variables.tf
│       │   ├── outputs.tf
│       │   └── versions.tf
│       │
│       └── cluster-iam/
│           ├── main.tf
│           ├── variables.tf
│           ├── outputs.tf
│           └── versions.tf
│
├── k8s/
│   ├── namespace.yaml
│   ├── postgres/
│   │   ├── secret.yaml.example
│   │   ├── service.yaml
│   │   ├── pvc.yaml
│   │   └── statefulset.yaml
│   │
│   ├── backend/
│   │   ├── deployment.yaml
│   │   └── service.yaml
│   │
│   ├── frontend/
│   │   ├── deployment.yaml
│   │   └── service.yaml
│   │
│   └── ingress.yaml
│
├── .github/
│   └── workflows/
│       └── ci-cd.yml
│
├── deploy/
│   ├── up.sh
│   └── down.sh
│
├── docker-compose.yml
├── .gitignore
└── README.md
```

### Directory responsibilities

| Directory | Responsibility |
|---|---|
| `frontend/` | React application and Nginx configuration |
| `backend/` | FastAPI application |
| `tests/` | Automated backend tests |
| `infra/terraform/bootstrap/` | ECR, GitHub OIDC and CI/CD IAM |
| `infra/terraform/cluster-iam/` | EKS OIDC and IRSA |
| `k8s/` | Kubernetes application manifests |
| `.github/workflows/` | CI/CD pipeline |
| `deploy/` | Infrastructure lifecycle scripts |

---

# 6. Seven-Milestone Execution Roadmap

Every milestone has four elements:

1. Objective.
2. Implementation tasks.
3. Verification evidence.
4. Completion gate.

Do not advance until the current milestone has passed its gate.

---

# MILESTONE 1 — Backend Testing and Reliability

<badge-placeholder/>

**Objective:** Establish a predictable, testable FastAPI backend before introducing cloud infrastructure.

A CI pipeline is only meaningful when it verifies actual application behavior.

## 1.1 Review database connection handling

Inspect the existing implementation before modifying it.

Review:

- How PostgreSQL connections are created.
- How cursors are created.
- How transactions are committed or rolled back.
- Whether connections close after successful requests.
- Whether exceptions leave database resources open.
- Whether Psycopg 3 context managers are used appropriately.

Avoid rewriting working code without identifying a real problem.

## 1.2 Implement request validation

Use appropriate Pydantic models.

| Field | Validation |
|---|---|
| `title` | Required |
| `title` | Minimum length: 1 |
| `title` | Maximum length: 255 |
| `description` | Optional |
| `description` | Maximum length: 2,000 |

Expected behavior:

- Missing title → HTTP 422.
- Empty title → HTTP 422.
- Valid title → accepted.
- Description exceeding 2,000 characters → HTTP 422.

## 1.3 Create an isolated test database

```text
Development database: taskdb
Testing database:     taskdb_test
```

Requirements:

1. Create `taskdb_test`.
2. Configure a dedicated `TEST_DATABASE_URL`.
3. Ensure pytest uses the test connection exclusively.
4. Create predictable test fixtures.
5. Clean up test data between cases.
6. Verify development data remains untouched.

**Critical safety rule:** Never allow tests to silently fall back to `taskdb`.

Fail clearly if the test database configuration is missing or points to an unexpected database.

## 1.4 Create test files

```text
tests/
├── conftest.py
└── test_tasks.py
```

`conftest.py`:
- Test environment configuration.
- FastAPI TestClient fixture.
- Test database connection.
- Predictable test cleanup.

`test_tasks.py`:

Implement the following 12 tests.

| # | Test | Expected result |
|---|---|---|
| 1 | Health endpoint | HTTP 200 |
| 2 | Create valid task | Successful creation |
| 3 | Create without title | HTTP 422 |
| 4 | Create empty title | HTTP 422 |
| 5 | List empty tasks | Empty list |
| 6 | List populated tasks | Existing tasks returned |
| 7 | Get existing task | Correct task returned |
| 8 | Get missing task | HTTP 404 |
| 9 | Partially update existing task | Updated task returned |
| 10 | Update missing task | HTTP 404 |
| 11 | Delete existing task | Successful deletion |
| 12 | Delete missing task | HTTP 404 |

Use independent test data. Tests must not rely on execution order.

## 1.5 Verification

```bash
pytest -v

printenv TEST_DATABASE_URL

docker compose up -d

docker compose ps

docker compose logs backend
```

Also verify:

- Development database data remains intact.
- Test data does not leak between cases.
- Existing frontend CRUD functionality still works.

## 1.6 Completion gate

- [ ] All 12 tests pass.
- [ ] Tests exclusively use `taskdb_test`.
- [ ] Development database is untouched.
- [ ] Request validation works.
- [ ] Database connections are properly managed.
- [ ] Existing CRUD functionality works.
- [ ] Docker Compose still works.
- [ ] No real credentials are committed.

**Required evidence before Milestone 2:**
- Complete test files.
- Relevant backend changes.
- Complete `pytest -v` output.
- Confirmation of database isolation.
- Confirmation that Docker Compose still works.

---

# MILESTONE 2 — AWS Foundation and Terraform

**Objective:** Provision the AWS resources needed for container storage and secure CI/CD authentication.

## 2.1 Prepare AWS

Tasks:

1. Verify AWS account access.
2. Install AWS CLI.
3. Select one AWS region.
4. Verify active account and region.
5. Configure AWS Budget notifications.
6. Review regional AWS pricing.

```bash
aws --version
aws sts get-caller-identity
aws configure list
```

**Cost awareness:** EKS, EC2, ALB, EBS, public IPv4, NAT Gateway and data transfer may incur charges.

A Budget is an alerting mechanism, not a spending cap.

## 2.2 Create Terraform bootstrap configuration

```text
infra/terraform/bootstrap/
├── main.tf
├── variables.tf
├── outputs.tf
└── versions.tf
```

### Resources

**1. ECR backend repository**

```text
taskflow-backend
```

**2. ECR frontend repository**

```text
taskflow-frontend
```

**3. GitHub OIDC identity provider**

Allows GitHub Actions to authenticate to AWS without permanent access keys.

**4. GitHub Actions IAM role**

Permissions should cover only the required operations:

- ECR authentication.
- Image layer upload.
- Image manifest publishing.
- EKS cluster discovery.
- Other explicitly required deployment operations.

Do not grant unrestricted administrator permissions.

## 2.3 Restrict GitHub OIDC trust

The trust policy must identify the intended repository and deployment branch.

Expected conditions:

```text
aud = sts.amazonaws.com

sub = repo:OWNER/REPOSITORY:ref:refs/heads/main
```

Replace the placeholders with the real repository information.

Avoid broad wildcard trust policies.

## 2.4 Terraform execution

```bash
cd infra/terraform/bootstrap

terraform fmt -check
terraform init
terraform validate
terraform plan
terraform apply
terraform output
```

Expected outputs:

- Backend ECR repository URI.
- Frontend ECR repository URI.
- GitHub Actions IAM role ARN.
- GitHub OIDC provider ARN.

## 2.5 Configure GitHub repository variables

| Name | Purpose |
|---|---|
| `AWS_REGION` | Selected AWS region |
| `AWS_DEPLOYER_ROLE_ARN` | OIDC deployment role |
| `ECR_BACKEND_REPOSITORY` | Backend repository URI |
| `ECR_FRONTEND_REPOSITORY` | Frontend repository URI |

Use repository variables for non-sensitive configuration and secrets only where genuinely necessary.

The IAM role ARN is not a password.

## 2.6 Completion gate

- [ ] AWS CLI works.
- [ ] Correct account and region selected.
- [ ] Budget notifications configured.
- [ ] Terraform formatting passes.
- [ ] Terraform validation passes.
- [ ] Terraform plan reviewed.
- [ ] Both ECR repositories exist.
- [ ] GitHub OIDC provider exists.
- [ ] IAM role exists.
- [ ] Trust policy restricts the intended repository and branch.
- [ ] Terraform state is excluded from Git.
- [ ] No permanent AWS keys are stored in GitHub.

**Required evidence:** Successful Terraform apply, reviewed plan and recorded outputs.

---

# MILESTONE 3 — EKS Cluster and AWS Controllers

**Objective:** Provision EKS and configure the AWS integrations required for ALB ingress and persistent storage.

## 3.1 Verify required tools

```bash
aws --version
eksctl version
kubectl version --client
terraform version
helm version
docker --version
```

## 3.2 Create EKS cluster

Use eksctl.

Initial configuration:

| Property | Decision |
|---|---|
| Cluster name | `taskflow` |
| Region | Previously selected region |
| Node group | Managed node group |
| Node count | Based on actual workload requirements |
| Instance type | Based on CPU, memory and cost |

Account for:

- Kubernetes system pods.
- Application resource requests.
- Available memory.
- Expected demonstration workload.
- Regional pricing.

Do not assume small instances can accommodate the complete application.

Create the cluster and configure kubeconfig:

```bash
aws eks update-kubeconfig \
  --region YOUR_REGION \
  --name taskflow
```

Verify:

```bash
kubectl get nodes
kubectl get namespaces
kubectl get pods -A
```

## 3.3 Enable EKS OIDC

Enable the cluster OIDC issuer.

This is required for IRSA and is separate from GitHub OIDC.

## 3.4 Configure cluster-dependent Terraform IAM

Create:

```text
infra/terraform/cluster-iam/
├── main.tf
├── variables.tf
├── outputs.tf
└── versions.tf
```

Provision:

1. EKS OIDC provider registration.
2. AWS Load Balancer Controller IAM role.
3. Controller IAM policy.
4. EBS CSI driver IAM role.
5. CSI driver IAM policy.

Trust policies must match:

- Correct EKS OIDC issuer.
- Correct audience.
- Correct Kubernetes namespace.
- Correct ServiceAccount.

Apply this configuration only after the EKS cluster exists.

## 3.5 Install and verify EBS CSI driver

Tasks:

1. Use the supported EKS installation method.
2. Associate the appropriate IRSA role.
3. Verify controller readiness.
4. Inspect logs for authorization errors.
5. Confirm persistent volume support.

## 3.6 Install AWS Load Balancer Controller

Tasks:

1. Configure IAM role.
2. Create or associate the Kubernetes ServiceAccount.
3. Install through Helm using official AWS instructions.
4. Verify ServiceAccount role annotation.
5. Confirm controller readiness.
6. Confirm ALB IngressClass availability.

## 3.7 Configure GitHub Actions EKS access

Tasks:

1. Create an EKS access entry for the GitHub deployment role.
2. Grant appropriate Kubernetes deployment permissions.
3. Restrict permissions to the TaskFlow namespace where possible.
4. Avoid unnecessary cluster-admin access.
5. Verify authentication and authorization.

## 3.8 Completion gate

- [ ] EKS cluster active.
- [ ] Kubernetes nodes Ready.
- [ ] System pods healthy.
- [ ] Kubeconfig points to the correct cluster.
- [ ] EKS OIDC enabled.
- [ ] Cluster-dependent Terraform applies successfully.
- [ ] EBS CSI driver healthy.
- [ ] CSI driver has correct IRSA permissions.
- [ ] AWS Load Balancer Controller healthy.
- [ ] Controller logs show no persistent IAM errors.
- [ ] ALB IngressClass exists.
- [ ] GitHub Actions access entry exists.
- [ ] Deployment permissions are appropriately restricted.

**Required evidence:** Healthy controllers, functioning cluster and verified access configuration.

---

# MILESTONE 4 — Kubernetes Manifests and First Deployment

**Objective:** Deploy the complete application to EKS and expose it through AWS ALB.

## 4.1 Create namespace

```text
k8s/namespace.yaml
```

Namespace:

```text
taskflow
```

All application resources belong in this namespace.

## 4.2 Deploy PostgreSQL

Files:

```text
k8s/postgres/
├── secret.yaml.example
├── service.yaml
├── pvc.yaml
└── statefulset.yaml
```

### StatefulSet

Requirements:

- One initial replica.
- Persistent storage.
- Kubernetes Secret references.
- Stable internal identity.
- Correct PostgreSQL data directory.
- Appropriate probes and resource configuration.

### Service

- Internal ClusterIP.
- Stable DNS endpoint.
- No public database exposure.

### Persistent Volume Claim

Initial learning configuration:

| Setting | Value |
|---|---|
| Storage | 5 GiB |
| Access mode | ReadWriteOnce |
| Storage | EBS-backed |
| Provisioner | EBS CSI driver |

Confirm the CSI driver works before expecting the PVC to bind.

### Secrets

Commit only:

```text
secret.yaml.example
```

Apply actual credentials separately. Never commit real Secret manifests.

## 4.3 Deploy FastAPI backend

Files:

```text
k8s/backend/
├── deployment.yaml
└── service.yaml
```

Deployment:

- Backend ECR image.
- Two replicas if capacity permits.
- Database environment variables.
- Secret references.
- Readiness and liveness probes.
- Resource requests and limits.
- Correct container port.

Service:

- ClusterIP.
- Internal port 8000.
- Correct pod selector.

FastAPI must remain internal.

## 4.4 Deploy React/Nginx frontend

Files:

```text
k8s/frontend/
├── deployment.yaml
└── service.yaml
```

Deployment:

- Frontend ECR image.
- Two replicas if capacity permits.
- Appropriate resources.
- Nginx serving React.
- Internal connectivity to FastAPI.

Service:

- ClusterIP.
- Internal HTTP port.
- Correct pod selector.

## 4.5 Configure Nginx reverse proxy

Nginx must target the internal Kubernetes backend Service.

Example DNS:

```text
backend.taskflow.svc.cluster.local
```

Verify:

- React API requests use the frontend origin.
- Nginx proxies API requests to FastAPI.
- Backend Service DNS resolves correctly.
- Docker Compose service names are not used in EKS.
- FastAPI is not publicly exposed.

## 4.6 Create ALB Ingress

File:

```text
k8s/ingress.yaml
```

Requirements:

- `ingressClassName: alb`.
- Appropriate ALB scheme.
- IP targets when using pod IP routing.
- Frontend Service as the backend.
- Valid AWS Load Balancer Controller annotations.
- Correct health-check configuration.

ALB exposes the frontend. Nginx handles API routing.

## 4.7 Push initial images to ECR

CI/CD does not exist yet.

Manually:

1. Build backend image.
2. Build frontend image.
3. Authenticate Docker to ECR.
4. Tag both images.
5. Push both images.
6. Update Kubernetes image references.

Use an initial explicit deployment tag.

The final pipeline will use immutable Git commit SHA tags.

## 4.8 Apply manifests in dependency order

1. Namespace.
2. PostgreSQL Secret.
3. PostgreSQL PVC and StatefulSet.
4. Backend Deployment and Service.
5. Frontend Deployment and Service.
6. Ingress.

Wait for PostgreSQL readiness before expecting backend health checks to pass.

## 4.9 Verification

```bash
kubectl get nodes

kubectl get pods -n taskflow

kubectl get services -n taskflow

kubectl get pvc -n taskflow

kubectl get ingress -n taskflow

kubectl describe ingress -n taskflow

kubectl get events -n taskflow \
  --sort-by=.metadata.creationTimestamp
```

Verify:

- [ ] Namespace exists.
- [ ] PostgreSQL pod Ready.
- [ ] PostgreSQL PVC Bound.
- [ ] Backend pods Ready.
- [ ] Frontend pods Ready.
- [ ] Backend connects to PostgreSQL.
- [ ] Nginx reaches backend Service.
- [ ] Ingress provisions an ALB.
- [ ] ALB hostname is available.
- [ ] React UI loads through ALB.
- [ ] API requests work through Nginx.
- [ ] Swagger works if configured through Nginx.
- [ ] Create, read, update and delete work.
- [ ] Database and backend are not publicly exposed.
- [ ] PostgreSQL data survives a pod restart while its PVC is retained.

**Required evidence:** Working end-to-end application through the ALB.

---

# MILESTONE 5 — GitHub Actions CI Pipeline

**Objective:** Automate testing, Docker builds, security scanning and ECR publishing.

## 5.1 Create workflow

```text
.github/workflows/ci-cd.yml
```

Use separate jobs with explicit dependencies and minimum permissions.

## 5.2 Job 1 — Test

Triggers:

- Pull requests.
- Pushes to `main`.

Responsibilities:

1. Check out repository.
2. Set up Python.
3. Start PostgreSQL service container.
4. Create/configure test database.
5. Install backend dependencies.
6. Install testing dependencies.
7. Run pytest.
8. Fail on test errors.

This job does not require AWS credentials.

The CI database must be isolated from development and deployment databases.

## 5.3 Job 2 — Build and Push

Runs only after successful tests and only for pushes to the intended deployment branch.

Responsibilities:

1. Check out repository.
2. Authenticate to AWS through GitHub OIDC.
3. Log in to ECR.
4. Configure Docker Buildx.
5. Build backend image.
6. Scan backend image.
7. Build frontend image.
8. Scan frontend image.
9. Push both images.

Use the Git commit SHA as the image tag.

```text
ECR_BACKEND_URI:<commit-sha>
ECR_FRONTEND_URI:<commit-sha>
```

Both images must correspond to the same source revision.

## 5.4 GitHub Actions permissions

Use only required permissions:

```yaml
contents: read
id-token: write
```

Grant OIDC permissions only to jobs that need AWS authentication.

Pull request code must not receive production AWS credentials.

## 5.5 Trivy security policy

| Setting | Policy |
|---|---|
| Tool | Trivy |
| Scan target | Backend and frontend images |
| Severity | CRITICAL |
| Exit code | 1 |
| Ignore unfixed | true |
| Action version | Verified full commit SHA |

Policy:

- Fail on CRITICAL vulnerabilities with available fixes.
- Ignore unfixed vulnerabilities under the chosen policy.
- Do not block the project on every HIGH or MEDIUM base-image finding.
- Do not claim a passing scan proves complete security.

**Action pinning:** Pin Trivy and all third-party GitHub Actions to verified 40-character commit SHAs.

Never invent or assume an action SHA. Verify it against the official repository.

## 5.6 Publishing requirements

Publish:

```text
ECR_BACKEND_URI:<commit-sha>
ECR_FRONTEND_URI:<commit-sha>
```

Publishing is allowed only when:

- Tests pass.
- Both builds succeed.
- Both security scans pass.

## 5.7 Completion gate

- [ ] Workflow YAML valid.
- [ ] Pull requests trigger tests.
- [ ] Main branch pushes trigger tests.
- [ ] Tests use isolated PostgreSQL.
- [ ] Build job depends on tests.
- [ ] AWS authentication uses OIDC.
- [ ] No permanent AWS access keys.
- [ ] Both images build successfully.
- [ ] Both images are scanned.
- [ ] Both images use commit SHA tags.
- [ ] Both images appear in ECR.
- [ ] Failed tests prevent publishing.
- [ ] Failed scans prevent publishing.
- [ ] Pull requests cannot publish production images.
- [ ] Third-party Actions use verified full SHAs.

**Required evidence:** Successful main-branch workflow that tests, builds, scans and publishes both images.

---

# MILESTONE 6 — GitHub Actions CD Pipeline

**Objective:** Deploy the exact tested and scanned images to EKS automatically.

## 6.1 Deployment job

Extend:

```text
.github/workflows/ci-cd.yml
```

The deployment job must:

- Depend on successful image publishing.
- Run only for the intended deployment branch and push event.
- Never deploy from ordinary pull requests.
- Use the exact image tags produced by CI.

## 6.2 Deployment sequence

1. Check out repository if needed.
2. Authenticate to AWS through OIDC.
3. Update kubeconfig.
4. Authenticate to the Kubernetes API.
5. Verify access to `taskflow`.
6. Update backend Deployment image.
7. Update frontend Deployment image.
8. Use the exact commit SHA from the build job.
9. Wait for backend rollout.
10. Wait for frontend rollout.
11. Perform an application health check.
12. Fail if rollout or health verification fails.

## 6.3 Immutable image deployment

```text
ECR_BACKEND_URI:<commit-sha>
ECR_FRONTEND_URI:<commit-sha>
```

Never deploy an unrelated or unverified image tag.

The build and deployment jobs must use the same commit SHA.

## 6.4 Kubernetes permissions

The GitHub Actions IAM role needs:

- AWS authentication.
- EKS cluster discovery.
- EKS access entry.
- Appropriate Kubernetes deployment permissions.

Restrict access to the TaskFlow namespace wherever possible.

Do not resolve permission issues by automatically granting unrestricted cluster-admin privileges.

## 6.5 Rollout verification

Use deliberate timeouts, such as 300 seconds.

```bash
kubectl get deployments -n taskflow

kubectl get pods -n taskflow

kubectl describe deployment backend -n taskflow

kubectl describe deployment frontend -n taskflow

kubectl get events -n taskflow \
  --sort-by=.metadata.creationTimestamp
```

Deployment names must match the actual manifests.

## 6.6 End-to-end pipeline test

Make a small visible application change.

Then:

1. Commit the change.
2. Push to `main`.
3. Observe GitHub Actions.
4. Verify tests pass.
5. Verify both images build.
6. Verify Trivy scans pass.
7. Verify ECR publishing.
8. Verify CD starts.
9. Verify Kubernetes rollout.
10. Confirm pod image SHA.
11. Open the application through ALB.
12. Confirm the visible change.

## 6.7 Completion gate

- [ ] CD depends on successful CI publishing.
- [ ] OIDC authentication works.
- [ ] No permanent AWS keys.
- [ ] EKS access entry works.
- [ ] Kubernetes permissions are appropriately restricted.
- [ ] Backend Deployment updates.
- [ ] Frontend Deployment updates.
- [ ] Both use expected commit SHA.
- [ ] Both rollouts succeed.
- [ ] Health check succeeds.
- [ ] Updated application is visible through ALB.
- [ ] Pull requests cannot deploy.
- [ ] Failed CI prevents deployment.

**Required evidence:** One push to `main` automatically tests, builds, scans, publishes, deploys and verifies the application.

---

# MILESTONE 7 — Documentation, Lifecycle and Final Review

**Objective:** Make TaskFlow reproducible, understandable, demonstrable and safely manageable.

## 7.1 Complete README

The README must document:

### Project overview
- Application purpose.
- Technology stack.
- Engineering objectives.
- Architecture decisions.

### Architecture
- System architecture diagram.
- Application request flow.
- CI pipeline.
- CD pipeline.
- AWS resource relationships.

### Local development
- Required tools.
- Environment variables.
- Docker Compose startup.
- Frontend URL.
- Backend API documentation.
- Test execution.
- PostgreSQL persistence.

### AWS infrastructure
- Selected region.
- Terraform bootstrap.
- eksctl cluster creation.
- EKS OIDC.
- IRSA.
- EBS CSI driver.
- AWS Load Balancer Controller.
- ECR repositories.

### Kubernetes
- Namespace.
- PostgreSQL StatefulSet.
- PVC and storage.
- Backend Deployment and Service.
- Frontend Deployment and Service.
- Ingress and ALB.
- Health checks.

### CI/CD
- GitHub Actions workflow.
- Test job.
- Docker builds.
- Trivy scans.
- ECR publishing.
- GitHub OIDC.
- Kubernetes deployment.
- Rollout verification.

### Security
- OIDC authentication.
- IAM least privilege.
- IRSA.
- Kubernetes Secrets.
- Image scanning.
- No publicly exposed database or backend.

### Limitations
- No full observability.
- Single PostgreSQL instance.
- No automated backups.
- No secret rotation.
- Single-region architecture.
- No production-grade disaster recovery.

### Cost and teardown
- Billable AWS resources.
- Budget alerts.
- Startup instructions.
- Cleanup instructions.
- Storage retention decisions.
- Resource verification.

## 7.2 Create lifecycle scripts

```text
deploy/
├── up.sh
└── down.sh
```

Create these scripts only after their underlying commands have been tested manually.

### deploy/up.sh

Responsibilities:

1. Verify required CLI tools.
2. Confirm AWS identity.
3. Confirm selected region.
4. Apply Terraform bootstrap.
5. Create EKS cluster if absent.
6. Update kubeconfig.
7. Enable EKS OIDC.
8. Apply cluster-dependent IAM.
9. Install or verify EBS CSI driver.
10. Install or verify AWS Load Balancer Controller.
11. Apply Kubernetes manifests.
12. Wait for application readiness.
13. Print useful deployment information.

The script must fail clearly when an operation fails.

### deploy/down.sh

Responsibilities:

1. Confirm AWS account, region and cluster.
2. Display destructive-operation warning.
3. Delete Ingress first.
4. Wait until ALB deletion is verified.
5. Delete application workloads and Services.
6. Handle PVC according to retention policy.
7. Delete EKS cluster through eksctl.
8. Verify EBS cleanup when deletion is intended.
9. Verify ALB and other billable resources.
10. Print cleanup summary.

Do not assume that a fixed 60-second delay proves an ALB has been deleted. Check AWS resource state.

Do not delete PostgreSQL storage without explicitly deciding whether data must be retained.

Keep ECR repositories by default.

Keep Terraform bootstrap resources by default. Destroy them only when intentionally removing the complete project infrastructure.

## 7.3 Cluster recreation considerations

A recreated EKS cluster may have a different OIDC issuer.

Therefore:

- Update cluster-dependent IAM trust relationships.
- Recheck IRSA roles.
- Recheck ServiceAccount annotations.
- Recreate EKS access entries when required.
- Reapply Kubernetes resources.
- Verify both AWS controllers again.

Never assume the previous cluster's IRSA configuration automatically works with a new cluster.

## 7.4 Completion gate

- [ ] README complete.
- [ ] Architecture diagram matches implementation.
- [ ] Local setup instructions verified.
- [ ] Test instructions verified.
- [ ] Terraform instructions documented.
- [ ] eksctl instructions documented.
- [ ] Kubernetes deployment documented.
- [ ] CI/CD documented.
- [ ] Security decisions explained.
- [ ] Limitations documented.
- [ ] Screenshots included.
- [ ] Lifecycle scripts tested.
- [ ] ALB deletion verified.
- [ ] EBS retention/deletion verified.
- [ ] ECR retention intentional.
- [ ] No secrets committed.
- [ ] Terraform state and plans excluded from Git.
- [ ] No unintended billable resources remain.

---

# 7. Cost Management

AWS resources may continue generating charges even when the application receives no traffic.

| Resource | Potential cost |
|---|---|
| EKS | Control plane hourly charges |
| EC2 | Worker node runtime |
| ALB | Load balancer hours and capacity units |
| EBS | Provisioned storage |
| Public IPv4 | Public address charges |
| NAT Gateway | Hourly and data-processing charges |
| Data transfer | Network traffic |

## Cost-control rules

1. Select the region deliberately.
2. Review AWS pricing before deployment.
3. Use the smallest viable node configuration.
4. Avoid unnecessary NAT infrastructure.
5. Delete unused ALBs.
6. Delete EKS when not needed.
7. Decide whether PostgreSQL data must survive teardown.
8. Retain ECR unless intentionally deleting it.
9. Configure AWS Budget alerts.
10. Verify AWS resources after cleanup.

Do not promise a fixed project cost. Actual spending depends on region, configuration, runtime and usage.

---

# 8. Security Requirements

Security is implemented alongside the relevant engineering milestones.

## 8.1 AWS identity and access

- No AWS keys committed to Git.
- No permanent AWS credentials in GitHub Actions.
- GitHub OIDC for CI/CD.
- Restricted repository and branch trust.
- Least-privilege IAM policies.
- Separate IRSA roles for AWS-integrated workloads.

## 8.2 Kubernetes security

- Dedicated namespace.
- PostgreSQL internal only.
- FastAPI internal only.
- Kubernetes Secrets for credentials.
- Real Secret manifests excluded from Git.
- Appropriate resource requests and limits.
- Health probes.
- Minimal workload permissions.

## 8.3 Container security

- Trivy scans both images.
- CRITICAL findings with available fixes block publishing.
- Unfixed vulnerabilities follow the selected ignore policy.
- Third-party Actions pinned to verified full SHAs.
- Commit SHA image tags.
- No deployment based on mutable `latest`.

## 8.4 Honest security claims

A passing Trivy scan does not prove an image is completely secure.

GitHub OIDC does not automatically guarantee least privilege.

Kubernetes Secrets are not a complete secret-management or rotation solution.

Document these limitations accurately.

---

# 9. Engineering Execution Method

This is a learning project, not a configuration-copying exercise.

For every milestone, follow the same process.

## Step 1 — Understand

Explain:

- What the component does.
- Why it is required.
- How it connects to the existing architecture.
- Which AWS or Kubernetes resources are involved.

## Step 2 — Design

Identify:

- Files to create or modify.
- Commands to execute.
- Dependencies.
- Expected outcomes.
- Common failure modes.
- Security and lifecycle risks.

## Step 3 — Implement

I write the configuration and application code myself.

Do not automatically generate the entire project implementation.

## Step 4 — Review

Review my implementation before execution.

Check:

- Configuration correctness.
- Security issues.
- Missing dependencies.
- IAM permissions.
- Networking.
- Resource lifecycle.
- Destructive operations.

## Step 5 — Test

Execute the relevant commands and compare actual results with expected behavior.

## Step 6 — Troubleshoot

When something fails:

1. Inspect logs.
2. Inspect Kubernetes events.
3. Inspect Terraform plans.
4. Inspect IAM permissions.
5. Identify the root cause.
6. Apply the smallest appropriate fix.
7. Repeat verification.

## Step 7 — Complete

Mark the milestone complete only when its verification requirements are satisfied.

Then begin the next milestone.

**Learning rule:** Explain the engineering reasoning behind commands and configurations rather than asking me to blindly copy them.

---

# 10. Final Definition of Done

The project is complete when all major engineering requirements are verified.

## Application

- [ ] React works locally.
- [ ] FastAPI works locally.
- [ ] PostgreSQL persists data.
- [ ] Docker Compose starts all services.
- [ ] Nginx serves frontend and proxies API requests.

## Testing

- [ ] pytest suite implemented.
- [ ] All 12 tests pass.
- [ ] Isolated test database verified.
- [ ] Request validation verified.
- [ ] Development data preserved.

## AWS and Terraform

- [ ] Terraform provisions both ECR repositories.
- [ ] Terraform provisions GitHub OIDC and IAM.
- [ ] eksctl provisions EKS.
- [ ] Terraform configures EKS OIDC and IRSA.
- [ ] EBS CSI driver works.
- [ ] AWS Load Balancer Controller works.

## Kubernetes

- [ ] Namespace exists.
- [ ] PostgreSQL StatefulSet works.
- [ ] PostgreSQL PVC is Bound.
- [ ] Backend Deployment works.
- [ ] Frontend Deployment works.
- [ ] Services route traffic correctly.
- [ ] ALB Ingress provisions an ALB.
- [ ] Application accessible through ALB.
- [ ] CRUD operations work through UI.

## CI/CD

- [ ] GitHub Actions runs pytest.
- [ ] Both Docker images build.
- [ ] Both images pass the defined Trivy policy.
- [ ] Images are published to ECR.
- [ ] Commit SHA tags are used.
- [ ] GitHub OIDC authentication works.
- [ ] CD updates both Deployments.
- [ ] Rollouts are verified.
- [ ] Updated application is accessible.

## Security and documentation

- [ ] No permanent AWS keys in GitHub Actions.
- [ ] IAM permissions appropriately scoped.
- [ ] No real secrets committed.
- [ ] Third-party Actions pinned to verified SHAs.
- [ ] README documents architecture and deployment.
- [ ] Known limitations documented.
- [ ] Cost and teardown documented.

## Lifecycle

- [ ] Startup procedure works.
- [ ] Teardown procedure works.
- [ ] ALB deletion verified.
- [ ] EBS retention/deletion intentional.
- [ ] ECR retention intentional.
- [ ] No unintended billable resources remain.

---

# 11. Current Execution Position

<badge-placeholder/>

**Active milestone:** MILESTONE 1 — Backend Testing and Reliability

Do not begin Terraform, AWS or EKS work yet.

## Immediate tasks

1. Review existing FastAPI implementation.
2. Review Psycopg 3 connection handling.
3. Create isolated `taskdb_test`.
4. Configure `TEST_DATABASE_URL`.
5. Create `tests/conftest.py`.
6. Create `tests/test_tasks.py`.
7. Implement the 12 test cases.
8. Fix actual connection lifecycle issues.
9. Add Pydantic request validation.
10. Run `pytest -v`.
11. Verify Docker Compose.
12. Confirm development database data remains untouched.

## Evidence required to advance

Provide:

- Test fixture implementation.
- Complete test suite.
- Relevant backend changes.
- Complete pytest output.
- Database isolation verification.
- Docker Compose verification.

Only after all Milestone 1 requirements pass will we begin Milestone 2.

---

# Final Engineering Principles

1. **One milestone at a time.**
2. Preserve working application components.
3. Do not expand project scope unnecessarily.
4. Never blindly copy infrastructure configurations.
5. Review security before deploying.
6. Verify actual resource state, not just command exit codes.
7. Protect persistent data.
8. Understand AWS costs before provisioning.
9. Document architectural trade-offs.
10. Never claim production readiness without the engineering guarantees to support it.

**Final objective:** Build a complete, demonstrable DevOps project and develop the ability to explain every major engineering decision in a technical interview.

PLAN
