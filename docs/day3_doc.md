# TASKFLOW
## Terraform & AWS Infrastructure — Learning Notes

A complete walkthrough of what we built, why we built it,
how Terraform manages it, what went wrong, how we fixed it,
and what we need to do next.

**Project:** TaskFlow
**Milestone:** AWS Infrastructure Provisioning
**Region:** ap-southeast-2 (Sydney)
**Infrastructure:** AWS + Terraform + EC2 + ECR + IAM
**Tools:** PowerShell, Git, and GitHub
**Learning approach:** Understand → Implement → Test → Troubleshoot → Verify
**Status:** Terraform infrastructure provisioned and SSH verified

## IMPORTANT: SECURITY ACTION REQUIRED BEFORE CONTINUING

During the terminal walkthrough, the following sensitive
credentials were exposed:

1. An AWS IAM secret access key.
2. An SSH private key.

Treat BOTH credentials as compromised.

### AWS ACCESS KEY
- Deactivate the exposed IAM access key in AWS IAM.
- Create a replacement access key.
- Update the GitHub Actions secrets:

```text
AWS_ACCESS_KEY_ID
AWS_SECRET_ACCESS_KEY
```

- Verify that GitHub Actions can authenticate with the new key.
- Revoke/delete the old key after confirming the replacement works.

The Terraform resource `aws_iam_access_key.ci` manages the key.
Coordinate the rotation with Terraform so that its state does not
continue to represent an outdated key.

### SSH PRIVATE KEY
The SSH private key was also exposed.

- Generate a completely new SSH key pair.
- Update the public key used by Terraform.
- Add the new public key to the EC2 user's authorized_keys,
  or recreate the EC2 instance with the new key pair.
- Test SSH using the new private key.
- Remove the old public key from authorized_keys.

Important:
Replacing an AWS EC2 key-pair resource does not automatically
change authorized_keys on an already-running EC2 instance.

If the instance is recreated, its root disk may be lost.
Check whether any important data exists before replacing it.

### GENERAL SECRET-HANDLING RULES
Never share or commit:

- AWS secret access keys
- SSH private keys
- Terraform state files
- Terraform plan files
- Real terraform.tfvars files
- Database passwords
- GitHub secrets

Do not assume deleting a message removes the risk.
Rotate exposed credentials.

## 1. PROJECT OVERVIEW

TaskFlow is a full-stack application that we are gradually
turning into a cloud-hosted DevOps project.

The application has three main components:

1. Frontend
   - React
   - Vite
   - Nginx

2. Backend
   - Python
   - FastAPI

3. Database
   - PostgreSQL
   - Psycopg 3

Component responsibilities at a glance:

| Component | Technology | Responsibility |
|---|---|---|
| Frontend | React, Vite, and Nginx | User interface and static-file/API routing |
| Backend | Python and FastAPI | API endpoints and application logic |
| Database | PostgreSQL and Psycopg 3 | Persistent task data |

Our goal is to learn how to take an application from local
development to a cloud deployment using real DevOps practices.

The infrastructure is being built in stages:

- Docker Compose for local development.
- Terraform for AWS infrastructure provisioning.
- Amazon ECR for Docker image storage.
- Amazon EC2 for the Kubernetes host.
- k3s for lightweight Kubernetes.
- GitHub Actions for CI/CD.

At this stage, we have completed the initial AWS infrastructure
provisioning with Terraform.

k3s and the Kubernetes application deployment are not installed
yet.

The broader project journey is:

```mermaid
flowchart TD
    A[Local development] --> B[Docker Compose]
    B --> C[Application testing]
    C --> D[Terraform and AWS]
    D --> E[Amazon ECR]
    E --> F[Amazon EC2]
    F --> G[k3s]
    G --> H[Kubernetes deployment]
    H --> I[GitHub Actions CI/CD]
    I --> J[Cloud-hosted TaskFlow]
```

### Milestone status snapshot

The following snapshot separates completed AWS foundation work
from the application deployment work that remains:

| Task | Status |
|---|---|
| Terraform configuration, formatting, and validation | Completed |
| Terraform execution plan review and apply | Completed |
| Backend and frontend ECR repositories | Created |
| CI IAM user and policy | Created |
| EC2 IAM role and instance profile | Created |
| SSH key pair and Security Group | Created |
| EC2 instance and Elastic IP | Running and associated |
| AWS CLI installation on EC2 | Verified |
| SSH connection to EC2 | Verified |
| Credential rotation | Required before continuing |
| k3s and Kubernetes workloads | Not started |
| PostgreSQL StatefulSet and persistent storage | Not started |
| Container images pushed to ECR | Not completed |
| GitHub Actions CI and SSH-based CD | Not started |
| Application health checks, HPA, Ingress, and observability | Not started |

Terraform validation and successful provisioning do not mean
that the application has been deployed. The EC2 machine is ready
for the next stage, but k3s and the TaskFlow workloads still need
to be installed and verified.

## 2. ARCHITECTURE

The infrastructure we have provisioned so far:

```text
                DEVELOPER
                    |
                    |
              GitHub Repository
                    |
                    |
             GitHub Actions
              (Future CI/CD)
                    |
                    |
             Amazon ECR
           /             \
          /               \
   Backend Image       Frontend Image
          \               /
           \             /
            \           /
             AWS CLOUD
                 |
                 |
              EC2
          Ubuntu Server
                 |
          Elastic IP
                 |
          Security Group
                 |
          IAM Instance Role
                 |
          Future k3s Cluster
```


The intended application architecture after the next stages:

```text
             INTERNET
                |
                |
            Elastic IP
                |
                |
         EC2 Security Group
                |
                |
         k3s ServiceLB :80
                |
                |
         Frontend Service
                |
                |
         Frontend Pod
         React + Nginx
                |
                |
         Backend Service
                |
                |
         Backend Pods
            FastAPI
                |
                |
         PostgreSQL Service
                |
                |
         PostgreSQL StatefulSet
                |
                |
           Persistent
            Volume
```


The EC2 instance will pull container images from ECR using
its IAM instance role.

GitHub Actions will use a separate IAM user to push images
to ECR.

This separation is intentional:

- GitHub Actions needs permission to push images.
- EC2 needs permission to pull images.
- EC2 does not need GitHub's IAM user credentials.

## 3. WHY TERRAFORM?

Terraform is an Infrastructure as Code (IaC) tool.

Instead of manually creating AWS resources through the AWS
Console, we describe the desired infrastructure in configuration
files.

Terraform reads those files and communicates with AWS APIs
to create, update, or delete infrastructure.

For example, instead of manually creating an EC2 instance:

```text
resource "aws_instance" "node" {
  ami           = var.ubuntu_ami
  instance_type = var.instance_type
}
```


Terraform understands that we want an EC2 instance with
the specified AMI and instance type.

Why this is useful:

- Infrastructure is documented in code.
- Resources can be recreated consistently.
- Changes can be reviewed before deployment.
- Infrastructure can be version-controlled.
- Manual configuration is reduced.
- Infrastructure changes become repeatable.

Terraform does not simply execute commands from top to bottom.
It builds a dependency graph and determines the order in which
resources should be created.

### Core Terraform concepts

| Concept | Meaning |
|---|---|
| Provider | Plugin that lets Terraform communicate with a platform such as AWS |
| Resource | Infrastructure object Terraform creates or manages |
| Data source | Reads information about infrastructure that already exists |
| Variable | Input value used to parameterize configuration |
| Output | Exposes a useful value after provisioning |
| State | Records Terraform's view of the resources it manages |
| Plan | Shows proposed infrastructure changes before they are applied |
| Apply | Executes the reviewed changes |
| Destroy | Removes managed resources and can cause data loss |

Terraform's lifecycle can be summarized as:

```mermaid
flowchart TD
    A[Terraform .tf files] --> B[AWS provider]
    A --> C[Dependency graph]
    D[Terraform state] --> C
    E[Existing AWS infrastructure] --> D
    B --> F[AWS APIs]
    C --> G[Execution plan]
    G --> H{Plan reviewed?}
    H -- No --> A
    H -- Yes --> I[terraform apply]
    I --> J[Updated AWS resources]
    I --> K[Updated Terraform state]
```

The diagram is conceptual. Terraform calculates dependencies from
references and state; it does not simply execute configuration
blocks from top to bottom.

For this project, the major dependency relationships can be
visualized as:

```mermaid
flowchart TD
    VPC[Default VPC data source] --> SUBNET[Default subnet data source]
    SUBNET --> EC2[EC2 instance]
    SG[Security Group] --> EC2
    KEY[EC2 key pair] --> EC2
    ROLE[EC2 IAM role] --> PROFILE[EC2 instance profile]
    PROFILE --> EC2
    ECR1[Backend ECR repository]
    ECR2[Frontend ECR repository]
    ADDRESS[Elastic IP allocation] --> EIP[EIP association]
    EC2 --> EIP
    EIP --> PUBLIC[Stable public endpoint]
```

This is a simplified relationship diagram, not Terraform's
generated dependency graph. Resource references in the actual
configuration determine the graph Terraform uses.

## 4. TERRAFORM PROJECT STRUCTURE

Our Terraform directory contains the infrastructure definition.

A clean structure looks like this:

```text
terraform/
|
|-- main.tf
|-- variables.tf
|-- outputs.tf
|-- terraform.tfvars
|-- terraform.tfvars.example
|-- .terraform.lock.hcl
|-- .gitignore
|
|-- .terraform/
|
|-- terraform.tfstate
|-- terraform.tfstate.backup
|
|-- tfplan
```


Purpose of each file:

### main.tf
Contains the AWS infrastructure resources and data sources.

### variables.tf
Defines configurable values such as:

- AWS region
- Project name
- EC2 instance type
- Ubuntu AMI ID
- SSH public key

### outputs.tf
Defines values Terraform displays after provisioning.

Examples:

- ECR repository URLs
- EC2 public IP
- CI access-key outputs

### terraform.tfvars
Contains actual values for the variables.

This is a local configuration file.
It must not be committed if it contains sensitive information.

### terraform.tfvars.example
A template showing which variables need to be configured.

It should contain placeholders, not private credentials.

### .terraform/
Terraform's local working directory.

It contains downloaded providers and other local metadata.

Do not commit it.

### .terraform.lock.hcl
Locks provider versions and provider checksums.

This file should normally be committed to Git.

### terraform.tfstate
Terraform's state database.

It records the relationship between Terraform configuration
and real infrastructure.

It can contain sensitive values.

Never commit or publicly share it.

### tfplan
A saved Terraform execution plan.

It may contain sensitive information.
Do not commit or publicly share it.

### File purpose and Git tracking summary

| Path | Purpose | Normally tracked by Git? |
|---|---|---|
| `main.tf` | AWS resources and data sources | Yes |
| `variables.tf` | Input variable declarations | Yes |
| `outputs.tf` | Useful values Terraform displays after provisioning | Yes |
| `terraform.tfvars` | Actual local variable values; may contain sensitive data | No |
| `terraform.tfvars.example` | Placeholder values and required variable names | Yes |
| `.gitignore` | Excludes sensitive and generated files | Yes |
| `.terraform.lock.hcl` | Locks provider selections and checksums | Yes |
| `.terraform/` | Downloaded providers and local metadata | No |
| `terraform.tfstate` and backups | Terraform's infrastructure state | No |
| `tfplan` / `*.tfplan` | Saved execution plan; may contain sensitive values | No |

The example variable file should contain placeholders only.
The lock file is different from the downloaded `.terraform/`
directory: commit the lock file for consistent provider selection,
but do not commit the downloaded working directory.

## 5. TERRAFORM CONFIGURATION

### 5.1 Terraform and provider requirements

Our configuration requires Terraform 1.5 or newer and the
AWS provider in the 5.x version range.

Conceptually:

```text
terraform {
  required_version = ">= 1.5.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
}
```


What is a provider?

A provider is a plugin that allows Terraform to communicate
with an external platform.

The AWS provider understands AWS resources such as:

- EC2
- IAM
- ECR
- VPC
- Security Groups
- Elastic IPs

During initialization, Terraform downloaded AWS provider
version 5.100.0.

The lock file records the selected provider version.

Representative requirements block:

```hcl
terraform {
  required_version = ">= 1.5.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
}
```

The version constraint allows compatible AWS provider releases
in the 5.x line. The lock file records the exact provider version
selected during initialization.

### 5.2 AWS provider configuration

The provider uses the configured AWS region:

```text
provider "aws" {
  region = var.region
}
```


Our region:

```text
ap-southeast-2
```


This is the Sydney region.

We selected this region because the AWS account has restrictions
on which regional resources can be provisioned.

AWS regions are geographically separate infrastructure areas.

Important:
An AMI ID is region-specific. An AMI from one AWS region
cannot simply be assumed to exist in another region.

### 5.3 Variables

Variables make Terraform configuration reusable.

Instead of hardcoding values throughout main.tf, we define
them once and reference them.

Our important variables include:

```text
region
project
instance_type
ubuntu_ami
ssh_public_key
```


The project name is used as a resource-name prefix.

For example, with:

```text
project = "taskflow"
```


Terraform creates names such as:

```text
taskflow-backend
taskflow-frontend
taskflow-ci
taskflow-ec2
```


The EC2 instance type is:

```text
t3.small
```


The SSH public key is provided through the local Terraform
variable configuration.

The actual private key must remain on the developer's computer.

Representative variable declarations:

```hcl
variable "region" {
  description = "AWS region"
  type        = string
  default     = "ap-southeast-2"
}

variable "project" {
  description = "Project name"
  type        = string
  default     = "taskflow"
}

variable "instance_type" {
  description = "EC2 instance type"
  type        = string
  default     = "t3.small"
}

variable "ubuntu_ami" {
  description = "Ubuntu AMI ID"
  type        = string
}

variable "ssh_public_key" {
  description = "SSH public key for EC2 access"
  type        = string
}
```

An example `terraform.tfvars` file should use placeholders rather
than real credentials or private key material:

```hcl
region         = "ap-southeast-2"
project        = "taskflow"
instance_type  = "t3.small"
ubuntu_ami     = "YOUR_VERIFIED_UBUNTU_AMI_ID"
ssh_public_key = "YOUR_PUBLIC_SSH_KEY"
```

The `ssh_public_key` value is public-key material. The matching
private key must remain local and must never be copied into
Terraform variables, GitHub source files, or a public repository.

### 5.4 Why did we hardcode the Ubuntu AMI?

Normally, Terraform can search for the latest Ubuntu AMI
using an AWS data source.

However, our AWS account's Service Control Policy blocked
the required `ec2:DescribeImages` permission.

Therefore, we obtained the AMI ID manually and supplied it
through a Terraform variable.

This avoids requiring Terraform to query the AMI catalogue.

The trade-off:

- It works around the account permission restriction.
- AMI updates must be checked manually.
- The AMI ID must belong to the selected region.
- The AMI architecture must match the EC2 instance architecture.

## 6. AWS NETWORKING

### 6.1 Default VPC

Our configuration uses:

```text
data "aws_vpc" "default" {
  default = true
}
```


What is a VPC?

A Virtual Private Cloud is a logically isolated network
inside AWS.

It provides the network environment in which resources
such as EC2 instances can operate.

We use the default VPC rather than creating a custom VPC.

Notice that this is a Terraform data source, not a resource.

Difference:

```text
resource
    Creates or manages infrastructure.

data source
    Reads information about existing infrastructure.
```


Therefore, this configuration does not create a new VPC.
It looks up the existing default VPC.

### 6.2 Default subnets

We also look up subnets associated with the default VPC.

A subnet is a smaller network segment inside a VPC.

Our EC2 resource uses the first subnet returned by the
subnet data source.

This is acceptable for a learning environment.

For a more advanced architecture, we should deliberately
select the subnet and Availability Zone rather than relying
on the first returned subnet.

### 6.3 Security Group

A Security Group acts as a virtual firewall for AWS resources.

It controls inbound and outbound network traffic.

Our EC2 Security Group contains these rules:

```text
Inbound:
    TCP 80
    Source: 0.0.0.0/0

    TCP 22
    Source: 0.0.0.0/0

Outbound:
    All traffic
    Destination: 0.0.0.0/0
```


Why port 80?

Port 80 is HTTP.

Our future frontend will be exposed through the k3s
ServiceLB using port 80.

Why port 22?

Port 22 is SSH.

We use SSH to access the Ubuntu EC2 instance.

Why allow outbound traffic?

The instance needs internet access for activities such as:

- Installing operating-system packages.
- Downloading AWS CLI.
- Installing k3s.
- Pulling container images.
- Communicating with AWS services.

Security consideration:

Allowing SSH from 0.0.0.0/0 means the SSH port is reachable
from any public IPv4 address.

We chose this for the learning deployment because GitHub-hosted
runner IP addresses can change.

It is a deliberate convenience-versus-security trade-off.

Better production alternatives include:

- AWS Systems Manager Session Manager.
- A self-hosted GitHub runner with static egress IP.
- Restricting SSH to trusted IP ranges.

Do not assume password authentication has been disabled
by our Terraform user_data script.

Verify the effective SSH configuration on the EC2 host.

A Security Group is stateful:
return traffic for an allowed connection is automatically
permitted.

Representative security-group structure:

```hcl
resource "aws_security_group" "node" {
  name   = "${var.project}-sg"
  vpc_id = data.aws_vpc.default.id

  ingress {
    description = "SSH access"
    from_port   = 22
    to_port     = 22
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  ingress {
    description = "HTTP access"
    from_port   = 80
    to_port     = 80
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
}
```

This example reflects the lab's current broad inbound rules.
For a real deployment, narrow SSH ingress to trusted addresses
or use a managed access method such as Systems Manager.

Representative default VPC and subnet lookups:

```hcl
data "aws_vpc" "default" {
  default = true
}

data "aws_subnets" "default" {
  filter {
    name   = "vpc-id"
    values = [data.aws_vpc.default.id]
  }
}
```

The EC2 configuration in this learning setup uses the first
subnet returned by the subnet data source. For a more deliberate
design, choose a subnet and Availability Zone explicitly and
confirm the selection before applying Terraform.

The current public SSH rule is a lab trade-off, not a recommended
production default. Restrict its source CIDR where possible or
consider AWS Systems Manager Session Manager or a runner with
controlled, static egress.

The network relationship can be summarized as:

```mermaid
flowchart LR
    U[Internet] --> E[Elastic IP]
    E --> SG[EC2 Security Group]
    SG --> EC2[EC2 instance in a VPC subnet]
    EC2 --> K3S[Future k3s cluster]
    SG -. allows SSH 22 and HTTP 80 .-> EC2
```

This shows the intended access path, not every AWS network
component. The security-group rules and subnet selection must
be verified in the actual Terraform configuration and plan.

## 7. AMAZON ECR

ECR stands for Elastic Container Registry.

It is AWS's managed container image registry.

We created two private ECR repositories:

```text
taskflow-backend
taskflow-frontend
```


Why do we need ECR?

Our application is containerized.

GitHub Actions will eventually:

1. Run tests.
2. Build the backend Docker image.
3. Build the frontend Docker image.
4. Scan the images.
5. Push the images to ECR.

The EC2 Kubernetes node will later pull these images
from ECR.

### 7.1 Image tag mutability

Our repositories use:

```text
image_tag_mutability = "MUTABLE"
```


What does mutable mean?

A mutable tag can be reused and moved to a different image.

For example:

```text
taskflow-backend:latest
```


We can push a new image using the same `latest` tag.

The tag then points to the newly pushed image.

Comparison:

```text
MUTABLE
    A tag can be reused.
    Useful for development tags such as latest.

IMMUTABLE
    A tag cannot be overwritten with another image.
    Useful for release tags and reproducible deployments.
```


A tag is not the same thing as an image digest.

```text
Tag:
    A human-readable reference.
    Example: latest or v1.0.0

Digest:
    A content-addressed SHA256 identifier
    representing the image content.
```


For stronger deployment traceability, we should use
commit-SHA-based image tags and consider immutable release tags.

### 7.2 Image scanning

Our ECR repositories have:

```text
scan_on_push = true
```


This requests ECR basic image scanning when an image is pushed.

It can identify known vulnerabilities in image packages.

However, this is not a complete security audit.

Our future GitHub Actions pipeline will also use Trivy
to scan container images.

Representative repository configuration:

```hcl
resource "aws_ecr_repository" "backend" {
  name                 = "${var.project}-backend"
  image_tag_mutability = "MUTABLE"

  image_scanning_configuration {
    scan_on_push = true
  }
}

resource "aws_ecr_repository" "frontend" {
  name                 = "${var.project}-frontend"
  image_tag_mutability = "MUTABLE"

  image_scanning_configuration {
    scan_on_push = true
  }
}
```

The exact resource definitions should be checked against the
Terraform files before applying changes. ECR push and deployment
are separate stages: creating repositories does not build or
publish images.

The intended image workflow is:

```mermaid
flowchart LR
    A[GitHub Actions] --> B[Run tests]
    B --> C[Build frontend and backend images]
    C --> D[Scan images with Trivy]
    D --> E[Push tagged images to ECR]
    E --> F[EC2 pulls images using its instance role]
    F --> G[k3s deploys the workloads]
```

Use commit-SHA tags to make deployed images traceable to source
revisions. Mutable tags such as `latest` can be useful during
development, but they make it harder to determine which image
was deployed at a particular time.

## 8. IAM — IDENTITY AND ACCESS MANAGEMENT

IAM controls who can access AWS and what actions they can perform.

We created two separate identity mechanisms:

1. IAM user for GitHub Actions.
2. IAM role for the EC2 instance.

These have different responsibilities.
### 8.1 IAM user for GitHub Actions

Our Terraform configuration creates an IAM user:

```text
aws_iam_user.ci
```


Its purpose is to allow GitHub Actions to authenticate
to AWS and push Docker images to ECR.

The IAM user has a custom policy.

That policy grants ECR operations such as:

- Obtaining an ECR authorization token.
- Uploading image layers.
- Completing image uploads.
- Publishing images.
- Reading image layers.

The policy is attached to the IAM user.

The important relationship is:

```text
IAM User
   |
   |
IAM Policy
   |
   |
ECR Permissions
```


The current policy uses Resource = "*" for its ECR actions.

For a learning setup this is straightforward, but it is
broader than necessary.

A tighter policy should:

- Allow ecr:GetAuthorizationToken on Resource "*".
- Restrict repository-specific actions to the two TaskFlow
  repository ARNs.

This follows the principle of least privilege.
### 8.2 IAM access key

Terraform creates an access key for the IAM CI user.

An IAM access key consists of:

```text
Access Key ID
Secret Access Key
```


GitHub Actions uses these credentials to authenticate
to AWS.

The corresponding GitHub repository secrets will be:

```text
AWS_ACCESS_KEY_ID
AWS_SECRET_ACCESS_KEY
```


Important distinction:

The access key is not an SSH key.

AWS access keys authenticate API requests to AWS.

SSH keys authenticate a user connecting to a server.
### 8.3 Sensitive Terraform outputs

Terraform can mark an output as sensitive.

For example:

```text
sensitive = true
```


This hides the value from normal Terraform CLI output.

However, it does NOT encrypt the value inside Terraform state.

This distinction is extremely important.

```text
Sensitive output
    Helps prevent accidental display.

Protected Terraform state
    Helps prevent unauthorized access to stored values.
```


Because the IAM secret access key is managed by Terraform,
the secret can exist inside terraform.tfstate.

Protect the state file carefully.

For a team environment, use a properly secured remote
Terraform backend with encryption and access controls.
### 8.4 IAM role for EC2

We also created an IAM role for the EC2 instance.

This is separate from the GitHub Actions IAM user.

The role is named using the TaskFlow project prefix.

Its trust policy allows the EC2 service to assume the role.

Conceptually:

```text
Principal:
    ec2.amazonaws.com

Action:
    sts:AssumeRole
```


What is a trust policy?

A trust policy answers:

```text
WHO is allowed to assume this role?
```


It does not describe the permissions the role receives.

We attached the AWS-managed policy:

```text
AmazonEC2ContainerRegistryReadOnly
```


This gives the EC2 instance permission to pull images
from ECR.

The relationship is:

```text
EC2 Instance
     |
     |
Instance Profile
     |
     |
  IAM Role
     |
     |
ECR Read-Only Policy
     |
     |
Pull Docker Images
```

### 8.5 IAM role vs instance profile

These two concepts are related but not identical.

### IAM Role
Defines the identity and permissions.

### Instance Profile
Provides the mechanism for attaching an IAM role to EC2.

The EC2 instance receives temporary role credentials
through the instance metadata service.

This means we do not need to place permanent AWS access
keys directly on the EC2 instance.

That is a much better design than storing static AWS
credentials inside the server.

The two AWS identities have separate jobs:

```mermaid
flowchart LR
    GHA[GitHub Actions] --> CI[IAM CI user]
    CI --> PUSH[ECR push permissions]
    EC2[EC2 instance] --> PROFILE[Instance profile]
    PROFILE --> ROLE[EC2 IAM role]
    ROLE --> PULL[ECR read permissions]
```

The EC2 instance should use its role's temporary credentials
for image pulls. Do not copy the CI user's static access keys
onto the EC2 host.

Representative least-privilege CI policy structure:

```hcl
data "aws_iam_policy_document" "ci_ecr" {
  statement {
    sid       = "GetAuthorizationToken"
    effect    = "Allow"
    actions   = ["ecr:GetAuthorizationToken"]
    resources = ["*"]
  }

  statement {
    sid    = "RepositoryImageOperations"
    effect = "Allow"
    actions = [
      "ecr:BatchCheckLayerAvailability",
      "ecr:CompleteLayerUpload",
      "ecr:InitiateLayerUpload",
      "ecr:PutImage",
      "ecr:UploadLayerPart"
    ]
    resources = [
      aws_ecr_repository.backend.arn,
      aws_ecr_repository.frontend.arn
    ]
  }
}
```

`ecr:GetAuthorizationToken` requires `"*"` as its resource scope.
Repository operations can be limited to the TaskFlow repository
ARNs. Add read actions only if the CI workflow actually needs to
pull or inspect images, and review the final policy before use.

Representative EC2 trust relationship and role attachment:

```hcl
data "aws_iam_policy_document" "ec2_assume_role" {
  statement {
    actions = ["sts:AssumeRole"]

    principals {
      type        = "Service"
      identifiers = ["ec2.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "ec2" {
  name               = "${var.project}-ec2-role"
  assume_role_policy = data.aws_iam_policy_document.ec2_assume_role.json
}

resource "aws_iam_role_policy_attachment" "ecr_read" {
  role       = aws_iam_role.ec2.name
  policy_arn = "arn:aws:iam::aws:policy/AmazonEC2ContainerRegistryReadOnly"
}

resource "aws_iam_instance_profile" "ec2" {
  name = "${var.project}-ec2-profile"
  role = aws_iam_role.ec2.name
}
```

The trust policy answers who can assume the role. The attached
permission policy answers what the role can do. The instance
profile is the EC2 attachment mechanism; it is not itself an
IAM role.

## 9. SSH KEY PAIR

SSH stands for Secure Shell.

It allows us to securely connect to a remote Linux server.

Our EC2 instance uses an SSH key pair.

The key pair contains:

```text
Public key
Private key
```


The public key is registered with AWS.

The private key stays on our local computer.

When EC2 launches, the public key is placed in the
Ubuntu user's authorized_keys file.

We connect using the private key.

Conceptually:

```text
Local Windows Machine
       |
       |
   Private Key
       |
       |
    SSH Client
       |
       |
    Internet
       |
       |
   EC2 Instance
       |
       |
 authorized_keys
       |
       |
  Ubuntu User
```


The private key must never be uploaded to GitHub or
shared publicly.

An Ed25519 key pair can be generated from PowerShell with:

```powershell
ssh-keygen -t ed25519 -f .\taskflow-key -N ''
```

The `-f` argument chooses the output path. `-N ''` requests an
empty passphrase; quoting can behave differently between shells,
so confirm the generated key and public-key file before using
them. Keep the private key local and protected.

Useful checks:

```powershell
Get-Content .\taskflow-key.pub
ssh-keygen -y -f .\taskflow-key
ssh -i .\taskflow-key ubuntu@YOUR_EC2_IP
```

The first command displays the public key. The second derives a
public key from the private key so the pair can be compared. The
last command attempts the SSH connection; replace the placeholder
with the current EC2 address.

### 9.1 What happened during SSH troubleshooting?

Our first SSH attempt failed with:

```text
Permission denied (publickey)
```


The problem was related to the key configuration.

We generated a key using a PowerShell command that did
not pass the intended empty passphrase correctly.

We then generated another key pair and checked that
the public key derived from the private key matched
the public key supplied to Terraform.

The verification command was:

```text
ssh-keygen -y -f PATH_TO_PRIVATE_KEY
```


This derives the public key from the private key.

It allows us to check whether the two files belong together.

We then replaced the Terraform key-pair resource and
the EC2 instance.

The instance was recreated so the new public key could
be installed during first boot.

### 9.2 SSH host key and known_hosts

During instance replacement, SSH reported that the
remote host identification had changed.

This happened because the recreated EC2 instance had
a different SSH host identity.

Our local computer had remembered the old host key
inside known_hosts.

We removed the stale entry using:

```text
ssh-keygen -R EC2_PUBLIC_IP
```


Then we connected again.

Important distinction:

```text
SSH client key
    Authenticates the user connecting to EC2.

SSH host key
    Helps the client verify the identity of the server.
```


They serve different purposes.

The private key was subsequently exposed, so generate
another fresh key pair before continuing.

The SSH authentication sequence is:

```mermaid
sequenceDiagram
    participant Developer as Developer SSH client
    participant EC2 as EC2 host
    Developer->>EC2: Initiate SSH connection
    EC2->>Developer: Request public-key authentication
    Developer->>EC2: Prove possession of private key
    EC2->>EC2: Match public key in authorized_keys
    EC2-->>Developer: Establish SSH session
```

This sequence is separate from SSH host-key verification:
the client key authenticates the user, while the host key helps
the client verify which server it reached.

## 10. AMAZON EC2

EC2 stands for Elastic Compute Cloud.

It provides virtual servers in AWS.

We created an Ubuntu EC2 instance to become our future
k3s Kubernetes node.

Our configuration includes:

```text
Instance type:
    t3.small

Operating system:
    Ubuntu

Root disk:
    20 GB gp3 EBS volume

Public access:
    Elastic IP

SSH:
    Key-based authentication

Permissions:
    IAM instance profile
```


### 10.1 What is an EC2 instance type?

The instance type determines the virtual CPU, memory,
networking capabilities, and other characteristics.

Our selected instance:

```text
t3.small
```


It provides approximately:

```text
2 vCPUs
2 GiB RAM
```


This is a small machine.

It is sufficient for learning and a lightweight
single-node k3s environment, but resource usage must
be monitored.

The future workload may include:

- k3s system components.
- Frontend pods.
- Backend pods.
- PostgreSQL.
- Container images and runtime processes.

If pods become Pending or OOMKilled, inspect actual
resource usage and consider reducing replicas.

For example, reduce frontend and backend replicas
before adding unnecessary workloads.

### 10.2 EBS root volume

Our EC2 instance has a 20 GB gp3 root volume.

EBS stands for Elastic Block Store.

It provides block storage for EC2 instances.

The root volume contains the operating system and
the instance's local filesystem.

Our configuration uses:

```text
delete_on_termination = true
```


This means the root volume is deleted when the instance
is terminated.

This matters because future k3s local-path storage
will be stored on the node's local disk.

If the instance is destroyed, database data stored
on that disk may also be lost.

Do not casually replace or destroy the EC2 instance
after deploying PostgreSQL.

Back up important database data first.

### 10.3 User data

Our EC2 resource contains a user_data bootstrap script.

User data is a script that cloud-init executes during
the instance's initial boot.

Our script performs these tasks:

1. Updates Ubuntu package information.
2. Installs curl.
3. Installs unzip.
4. Downloads AWS CLI v2.
5. Extracts the AWS CLI package.
6. Installs AWS CLI.
7. Removes temporary installation files.

This script does NOT install k3s.

k3s installation belongs to the next infrastructure stage.

The configuration uses:

```text
user_data_replace_on_change = false
```


This means changing user data does not automatically
force instance replacement through this setting.

Representative EC2 configuration:

```hcl
resource "aws_instance" "node" {
  ami                    = var.ubuntu_ami
  instance_type          = var.instance_type
  subnet_id              = data.aws_subnets.default.ids[0]
  vpc_security_group_ids = [aws_security_group.node.id]
  iam_instance_profile   = aws_iam_instance_profile.ec2.name
  key_name               = aws_key_pair.ci.key_name

  root_block_device {
    volume_size           = 20
    volume_type           = "gp3"
    delete_on_termination = true
  }

  user_data_replace_on_change = false
}
```

This is a representative excerpt, not a guarantee that every
line matches the current repository configuration. In
particular, review the AMI, subnet, key, IAM profile, and disk
settings in the actual Terraform plan before applying changes.

The bootstrap user data installs the AWS CLI but does not install
k3s. A representative script outline is:

```bash
#!/bin/bash
apt-get update -y
apt-get install -y curl unzip
curl "https://awscli.amazonaws.com/awscli-exe-linux-x86_64.zip" \
  -o "awscliv2.zip"
unzip awscliv2.zip
./aws/install
rm -rf aws awscliv2.zip
```

Bootstrap scripts run on the instance during initialization.
Check cloud-init logs and verify installed tools on the host;
do not infer successful installation only from a completed
Terraform apply.

## 11. ELASTIC IP

An Elastic IP is a static public IPv4 address allocated
to an AWS account.

We created an Elastic IP and associated it with the EC2
instance.

Why do we need it?

A normal automatically assigned public IP can change
when an instance is stopped and started.

An Elastic IP provides a stable public address that
can be associated with an instance.

Our relationship is:

```text
Elastic IP
    |
    |
EC2 Instance
```


Terraform manages the association.

When the instance is replaced, Terraform can associate
the Elastic IP with the replacement instance.

This gives us a stable public endpoint for the future
TaskFlow deployment.

An Elastic IP is a stable address, not a health check or
load balancer. The application still needs to be running and
reachable through the Security Group and Kubernetes service.

Representative allocation and association:

```hcl
resource "aws_eip" "node" {
  domain = "vpc"
}

resource "aws_eip_association" "node" {
  instance_id   = aws_instance.node.id
  allocation_id = aws_eip.node.id
}
```

The Elastic IP and its association are separate Terraform
resources. The association connects the stable address to the
instance, and can be updated when the instance is replaced.

```mermaid
flowchart LR
    U[Internet user] --> E[Elastic IP]
    E --> S[EC2 Security Group]
    S --> I[EC2 instance]
    I --> K[Future k3s services]
```

## 12. TERRAFORM COMMANDS WE USED

Understanding the Terraform workflow is essential.

The general workflow is:

```text
Write Configuration
       |
       |
   terraform fmt
       |
       |
   terraform init
       |
       |
  terraform validate
       |
       |
   terraform plan
       |
       |
   Review Plan
       |
       |
   terraform apply
       |
       |
  Verify Resources
```


### 12.1 terraform fmt

Command:

```text
terraform fmt
```


Purpose:

Formats Terraform configuration files consistently.

It does not create infrastructure.

It improves readability and helps maintain consistent
configuration style.

We formatted:

```text
main.tf
variables.tf
```


### 12.2 terraform init

Command:

```text
terraform init
```


Purpose:

Initializes the Terraform working directory.

It downloads required providers and prepares the project.

Our first validation attempt failed because the required
provider had not yet been initialized.

We ran terraform init.

Terraform downloaded the AWS provider and created
the provider lock file.

### 12.3 terraform validate

Command:

```text
terraform validate
```


Purpose:

Checks whether Terraform configuration is structurally valid.

It can detect problems such as:

- Invalid resource arguments.
- Incorrect block structure.
- Invalid references.
- Configuration syntax errors.

It does not prove that AWS will allow every resource
to be created.

Our validation succeeded after initialization.

### 12.4 terraform plan

Command:

```text
terraform plan -out=tfplan
```


Purpose:

Creates an execution plan.

Terraform compares:

- Our configuration.
- Its current state.
- The real infrastructure information it can retrieve.

It then calculates the changes needed to reach the
desired configuration.

Our first plan attempt prompted for the missing SSH
public-key variable.

We interrupted it, generated the SSH key pair,
configured the variable, and ran the plan again.

The successful plan showed:

```text
13 to add
0 to change
0 to destroy
```


This meant Terraform intended to create 13 resources.

### 12.5 terraform show

Command:

```text
terraform show tfplan
```


Purpose:

Displays the saved execution plan.

We used this to inspect what Terraform intended to create
before applying it.

This is an important review step.

### 12.6 terraform apply

Command:

```text
terraform apply tfplan
```


Purpose:

Applies the saved execution plan.

Because we supplied the saved plan file, Terraform
applied the reviewed plan rather than generating a
new plan interactively.

Terraform created the planned AWS resources.

### 12.7 terraform output

Command:

```text
terraform output
```


Purpose:

Displays configured Terraform outputs.

For a single string output:

```text
terraform output -raw OUTPUT_NAME
```


Be careful with sensitive outputs.

Do not paste secret output values into terminals that
are being recorded, screenshots, chat messages, or logs.

### 12.8 Useful inspection commands

List resources tracked by Terraform:

```text
terraform state list
```


Inspect one resource:

```text
terraform state show RESOURCE_ADDRESS
```


Show the current configuration and state:

```text
terraform show
```


Create a fresh plan:

```text
terraform plan
```


Format all Terraform files:

```text
terraform fmt -recursive
```


Validate the configuration:

```text
terraform validate
```


Do not run terraform destroy as a routine cleanup command.

It can remove infrastructure and cause data loss.

## 13. WHAT HAPPENED DURING OUR TERMINAL SESSION?

This section records the important sequence of work.

### STEP 1 — FORMATTING

We ran:

```text
terraform fmt
```


Terraform formatted the configuration files.

### STEP 2 — INITIALIZATION

We initially ran validation before initializing Terraform.

Terraform reported that the required provider was missing.

We then ran:

```text
terraform init
```


Terraform downloaded the AWS provider.

### STEP 3 — VALIDATION

We ran:

```text
terraform validate
```


The configuration passed validation.

### STEP 4 — MISSING SSH VARIABLE

Our first plan attempt requested the SSH public key.

This happened because the required variable had not yet
been supplied.

We generated an SSH key pair and configured the public
key through terraform.tfvars.

### STEP 5 — PLAN

We ran:

```text
terraform plan -out=tfplan
```


Terraform calculated the required infrastructure changes.

The plan showed 13 resources to create.

### STEP 6 — REVIEW

We inspected the plan:

```text
terraform show tfplan
```


This helped us review the resources before creating them.

### STEP 7 — APPLY

We ran:

```text
terraform apply tfplan
```


Terraform provisioned the AWS infrastructure.

### STEP 8 — VERIFY ECR

We used AWS CLI commands to inspect the ECR repositories.

The purpose was to verify that the repositories existed
in the AWS account.

### STEP 9 — VERIFY EC2

We used AWS CLI to inspect the EC2 instance state.

The instance was running.

### STEP 10 — SSH TROUBLESHOOTING

Our first SSH attempt failed.

We investigated the key configuration, generated a
replacement key, and verified the public/private key
relationship.

We replaced the key-pair resource and EC2 instance.

The old SSH host-key entry was removed from known_hosts.

We then successfully connected to Ubuntu.

### STEP 11 — VERIFY THE SERVER

After connecting, we ran commands to inspect:

- Linux system information.
- AWS CLI installation and version.

This confirmed that SSH access worked and the AWS CLI
was installed.

### STEP 12 — GIT COMMIT AND PUSH

We committed the Terraform infrastructure changes
and pushed them to GitHub.

The commit summary reported:

```text
6 files changed
254 insertions
3 files deleted
```


The commit message described the Terraform infrastructure
work, including EC2, ECR, IAM, and Elastic IP.

We should still verify which files were included in Git
and confirm that no sensitive files were committed.

## 14. POWERSHELL COMMANDS AND ISSUES

We used Windows PowerShell for the Terraform workflow.

Some commands commonly used in Linux terminals are not
built into standard PowerShell.

Common command equivalents:

| Linux command | PowerShell equivalent | Use |
|---|---|---|
| `touch file.txt` | `New-Item file.txt -ItemType File` | Create a file |
| `cat file.txt` | `Get-Content file.txt` | Read a file |
| `grep pattern file.txt` | `Select-String pattern file.txt` | Search file contents |
| `rm file.txt` | `Remove-Item file.txt` | Remove a file |
| `ls` | `Get-ChildItem` | List directory contents |
| `pwd` | `Get-Location` | Print the current directory |

For example:

```text
touch
grep
```


These may work in Git Bash or WSL, but not in standard
PowerShell unless additional tools are installed.

Useful PowerShell equivalents:

Create an empty file:

```text
New-Item -ItemType File -Path .\filename
```


Read a file:

```text
Get-Content .\filename
```


Search a file:

```text
Select-String -Path .\filename -Pattern "terraform"
```


Check whether a file exists:

```text
Test-Path .\filename
```


Remove a file:

```text
Remove-Item .\filename
```


Inspect Git status:

```text
git status
```


Search tracked files:

```text
git ls-files
```


Check .gitignore:

```text
Get-Content .gitignore
```


### 14.1 Git commands we used

Stage changes:

```text
git add .
```


Unstage staged changes:

```text
git restore --staged .
```


Important:
Unstaging does not delete files.

Commit changes:

```text
git commit -m "M2: Terraform infrastructure"
```


Push changes:

```text
git push
```


Check working-tree status:

```text
git status
```


### 14.2 LF and CRLF warning

Git may display a warning about LF being replaced by CRLF.

These are line-ending formats.

```text
LF
    Common on Linux and Unix systems.

CRLF
    Common on Windows.
```


This warning is generally informational.

For consistent cross-platform line endings, a project
can define a .gitattributes file.

## 15. TERRAFORM STATE AND GIT SECURITY

Terraform state is one of the most important files
in an Infrastructure as Code project.

It records information about managed resources.

For example:

- EC2 instance identifiers.
- ECR repository identifiers.
- IAM resource information.
- Generated access-key information.
- Resource attributes.

Terraform uses state to understand which real AWS
resources correspond to its configuration.

The state file may contain sensitive values.

Therefore, our .gitignore should include:

```text
.terraform/
*.tfstate
*.tfstate.*
*.tfvars
*.tfplan
tfplan
crash.log
```


The example variable file should remain trackable:

```text
!terraform.tfvars.example
```


The provider lock file should normally remain trackable:

```text
.terraform.lock.hcl
```


Do not ignore the lock file just because it is generated
during terraform init.

### 15.1 Verify Git tracking

Check whether sensitive files are tracked:

```text
git ls-files | Select-String "tfvars$|tfstate|tfplan|taskflow-key"
```


Review the output carefully.

Also inspect:

```text
git status
```


A file being absent from the latest commit does not
automatically prove that it was never committed.

If credentials or state were committed previously:

- Rotate the exposed credentials.
- Review Git history.
- Remove sensitive material from repository history where
  appropriate.
- Coordinate with collaborators before rewriting history.

Removing a secret from the latest version of a file
does not make an exposed credential safe again.

The safe Git workflow for infrastructure changes is:

```mermaid
flowchart LR
    W[Review working-tree changes] --> S[Stage intended files]
    S --> C[Review staged diff]
    C --> V[Verify no secrets or state files are staged]
    V --> M[Commit]
    M --> P[Push]
```

For example, `git add .` stages every eligible change, so inspect
`git status` and the staged diff before committing. Do not rely
only on the filename or `.gitignore`; confirm that Terraform
state, real variable files, saved plans, and private keys are
not tracked.

## 16. WHAT WE HAVE CREATED IN AWS

Our successful Terraform apply created 13 resources.

The resource groups were:

### ECR
1. Backend ECR repository.
2. Frontend ECR repository.

### IAM FOR GITHUB ACTIONS
3. CI IAM user.
4. CI IAM policy.
5. CI policy attachment.
6. CI access key.

### IAM FOR EC2
7. EC2 IAM role.
8. EC2 managed-policy attachment.
9. EC2 instance profile.

### EC2 ACCESS AND NETWORKING
10. EC2 SSH key-pair resource.
11. EC2 Security Group.
12. EC2 instance.
13. Elastic IP and its association, as represented by

```text
the Terraform resources in the applied configuration.
```


The exact resource count should always be confirmed using:

```text
terraform state list
```


This is the source of truth for the resources currently
tracked by this Terraform working directory.

### Verify AWS resources directly

Terraform state reports what this working directory tracks.
AWS CLI inspection checks what the current AWS identity can
see in the selected region. Both views are useful; neither
should be substituted for reviewing the other.

List ECR repositories:

```powershell
aws ecr describe-repositories --region ap-southeast-2
```

List running EC2 instances:

```powershell
aws ec2 describe-instances `
  --region ap-southeast-2 `
  --filters "Name=instance-state-name,Values=running"
```

Also useful:

```powershell
terraform output
terraform state list
terraform state show RESOURCE_ADDRESS
```

Avoid printing sensitive outputs in recorded terminals, screenshots,
chat messages, or logs. A successful `terraform apply` only confirms
the planned infrastructure operations completed; it does not prove
that k3s, PostgreSQL, the application, or CI/CD is healthy.

## 17. WHAT IS WORKING RIGHT NOW?

Based on the completed terminal session:

```text
Terraform formatting
    Completed

Terraform initialization
    Completed

Terraform validation
    Successful

Terraform plan
    Successful

Terraform apply
    Successful

ECR repositories
    Created

IAM CI user and policy
    Created

EC2 IAM role
    Created

EC2 instance
    Running

Elastic IP
    Associated

SSH connection
    Successfully verified

Ubuntu server
    Accessible

AWS CLI
    Installed and verified

Git commit
    Created

Git push
    Completed
```


Not completed yet:

```text
k3s installation
Kubernetes manifests
PostgreSQL StatefulSet deployment
Backend Kubernetes deployment
Frontend Kubernetes deployment
ECR image publishing
GitHub Actions CI workflow
GitHub Actions CD workflow
End-to-end cloud deployment
```


The AWS infrastructure is provisioned, but the TaskFlow
application is not yet deployed to Kubernetes.

## 18. IMPORTANT DESIGN DECISIONS AND TRADE-OFFS

### 18.1 Single-node Kubernetes

We are using k3s on one EC2 instance.

Advantages:

- Lower cost.
- Easier to understand.
- Fewer AWS resources.
- Good for learning Kubernetes fundamentals.

Limitations:

- No worker-node redundancy.
- No high availability.
- Node failure affects the entire cluster.
- Local storage is tied to the node.

This is a learning architecture, not a production HA design.

### 18.2 Local-path storage

The planned PostgreSQL StatefulSet will use k3s local-path
storage.

This stores data on the Kubernetes node's local disk.

Advantages:

- Simple setup.
- No separate storage service required.
- Good for learning StatefulSets and PVCs.

Limitations:

- Data is tied to the node.
- It is not replicated across nodes.
- Destroying the EC2 instance can destroy the data.
- It is not a replacement for a proper backup strategy.

### 18.3 Static GitHub Actions credentials

Our account restrictions prevent us from using the intended
OIDC-based GitHub Actions authentication approach.

Therefore, the current plan uses a dedicated IAM user
with static access keys.

This is less desirable than short-lived federated credentials.

We must protect and rotate these keys.

### 18.4 SSH deployment

The planned CD workflow connects to EC2 using SSH.

This is straightforward for learning.

However, SSH-based deployment creates a public management
access path.

A production design should consider alternatives such as
AWS Systems Manager or a self-hosted runner with controlled
network access.

### 18.5 Resource constraints

The EC2 instance has approximately 2 GiB RAM.

We must keep the Kubernetes workload small.

If pods cannot schedule or containers are killed due to
memory pressure:

1. Inspect pod events.
2. Inspect container logs.
3. Check actual node memory usage.
4. Reduce unnecessary replicas.
5. Reassess the instance size if needed.

Do not add extra infrastructure components without
understanding their resource requirements.

### 18.6 Why this lab does not use EKS, RDS, or GitHub OIDC

The original managed-Kubernetes approach required AWS account
capabilities that are restricted in this environment. The
learning plan therefore uses single-node k3s on EC2 rather than
EKS. This keeps the exercise within the available account
constraints and the approximate low-cost lab budget; it does not
provide EKS's managed control plane or high-availability design.

PostgreSQL is planned as a Kubernetes StatefulSet with
node-local storage so the project can practice StatefulSets,
Services, PVCs, and storage behavior. This is a learning choice,
not a claim that self-managed PostgreSQL is operationally
equivalent to RDS. It requires separate backup, restore, upgrade,
and availability work.

GitHub OIDC is not available under the current account
restrictions, so the existing plan uses a dedicated IAM user
whose credentials are stored as GitHub Actions secrets. This
creates a credential-rotation responsibility. Prefer short-lived
federated credentials when the account and workflow can support
them.

## 19. NEXT STEPS

Before continuing to k3s, complete the security cleanup.

### SECURITY CHECKLIST

[ ] Deactivate the exposed AWS access key.

[ ] Create a replacement IAM access key.

[ ] Update GitHub Actions AWS secrets.

[ ] Verify the replacement credentials work.

[ ] Revoke the exposed access key.

[ ] Generate a new SSH key pair.

[ ] Update Terraform's SSH public-key variable.

[ ] Install the new public key on EC2 or recreate the instance.

[ ] Verify SSH access using the new private key.

[ ] Remove the old public key from authorized_keys.

[ ] Review the effective SSH server configuration.

[ ] Verify .gitignore.

[ ] Confirm Terraform state is not tracked by Git.

[ ] Confirm terraform.tfvars is not tracked by Git.

[ ] Confirm tfplan is not tracked by Git.

[ ] Confirm no private key is tracked by Git.

[ ] Confirm .terraform.lock.hcl is committed.

[ ] Check whether any secrets were committed in Git history.

[ ] Confirm whether any important data exists before replacing

```text
or destroying the EC2 instance.
```


After these checks, continue with the next milestone.

## 20. UPCOMING IMPLEMENTATION ROADMAP

### M2 — AWS INFRASTRUCTURE

Current stage.

- Terraform configuration.
- ECR repositories.
- IAM CI user.
- EC2 IAM role.
- Security Group.
- SSH key pair.
- EC2 instance.
- Elastic IP.

Remaining:
Credential rotation and security verification.

### M3 — INSTALL k3s

Install k3s on the Ubuntu EC2 instance.

The intended configuration:

- Single-node k3s cluster.
- Disable the default Traefik ingress controller.
- Use k3s ServiceLB for the frontend LoadBalancer Service.
- Configure kubectl access.
- Verify node readiness.

### M4 — KUBERNETES DEPLOYMENT

Create Kubernetes manifests for:

- PostgreSQL StatefulSet.
- PostgreSQL headless Service.
- PostgreSQL PVC.
- Backend Deployment.
- Backend ClusterIP Service.
- Frontend Deployment.
- Frontend LoadBalancer Service.
- Required ConfigMaps and Secrets.
- ECR image-pull authentication.

The frontend Nginx configuration must proxy API requests
to the Kubernetes backend Service.

Expected internal backend address:

```text
backend:8000
```


This replaces the local Docker Compose service address
used during local development.

### M5 — CONTINUOUS INTEGRATION

Create GitHub Actions CI workflow.

The workflow should:

1. Check out the repository.
2. Start a temporary PostgreSQL service.
3. Run backend tests.
4. Build the backend image.
5. Build the frontend image.
6. Scan images using Trivy.
7. Authenticate to AWS.
8. Push images to ECR.

Important:

The Trivy GitHub Action must use a verified immutable
40-character commit SHA.

Never invent or copy a placeholder SHA.

### M6 — CONTINUOUS DEPLOYMENT

Create the GitHub Actions CD workflow.

The planned deployment sequence:

1. Connect to EC2 through SSH.
2. Refresh ECR authentication.
3. Update the Kubernetes image-pull secret.
4. Update the backend image.
5. Update the frontend image.
6. Wait for Kubernetes rollouts.
7. Run an application health check.

ECR authentication tokens expire after 12 hours.

Refresh the image-pull secret before every deployment.

The planned CI and CD responsibilities are distinct:

```mermaid
flowchart LR
    DEV[Developer] --> REPO[GitHub repository]
    REPO --> ACTIONS[GitHub Actions]
    ACTIONS --> CI[CI: test, build, scan, and push]
    CI --> ECR[Amazon ECR]
    ACTIONS --> CD[CD: connect to EC2 and update workloads]
    ECR --> NODE[EC2 / k3s pulls images]
    CD --> NODE
    NODE --> HEALTH[Wait for rollout and check health]
```

CI produces and publishes artifacts. CD changes the running
deployment and verifies the result. A successful image push
alone does not prove that the application is healthy.

### M7 — DOCUMENTATION AND FINAL VERIFICATION

Document:

- Architecture.
- Terraform infrastructure.
- Kubernetes resources.
- CI/CD workflow.
- Deployment instructions.
- Troubleshooting.
- Security decisions.
- Cost limitations.
- Storage limitations.
- Cleanup procedure.

The README must clearly state that the deployment
is a single-node learning environment.

It does not provide:

- High availability.
- Multi-node fault tolerance.
- Durable replicated storage.
- Automated database backups.
- A complete observability stack.
- Production-grade credential rotation.
- Production-grade network isolation.

### Future production-oriented improvements

These are future evaluation areas, not features that are already
implemented in the current lab:

- Add Horizontal Pod Autoscaling only after defining resource
  requests, limits, and meaningful scaling metrics.
- Evaluate Ingress and TLS routing after the basic ServiceLB
  path is understood and verified.
- Introduce Kubernetes RBAC and review service-account
  permissions.
- Add centralized logs, metrics, and alerting.
- Establish and test PostgreSQL backup and restore procedures.
- Revisit secret storage and rotation; do not treat GitHub
  repository secrets as a complete production secrets platform.
- Review resource limits and the EC2 sizing against observed
  workload behavior.
- Evaluate durable storage that survives node replacement.

## 21. IMPORTANT CLEANUP WARNINGS

Never use this command casually:

```text
terraform destroy
```


It can delete AWS infrastructure.

Depending on the current resources and configuration,
it can also result in loss of the EC2 root volume.

The future PostgreSQL local-path data may live on that disk.

Similarly, deleting a PostgreSQL PVC can delete the
associated persistent data depending on the storage
provisioner and reclaim behavior.

Before destroying infrastructure:

1. Export important PostgreSQL data.
2. Verify that the backup is usable.
3. Confirm which volumes and resources will be deleted.
4. Review the Terraform destroy plan.
5. Only proceed when data loss is acceptable.

Never use:

```text
docker compose down -v
```


as a routine cleanup command for the local development
environment.

The `-v` option removes named volumes and can delete
the local PostgreSQL data.

## 22. HOW TO THINK LIKE A DEVOPS ENGINEER

The important lesson is not simply knowing Terraform commands.

The important lesson is understanding the relationships
between infrastructure components.

For example:

Why does EC2 need an IAM role?

Because the Kubernetes node needs permission to pull
private images from ECR.

Why does GitHub Actions need a different IAM identity?

Because the CI pipeline needs permission to publish images,
not unrestricted access to the EC2 instance.

Why do we need a Security Group?

Because the EC2 instance needs controlled network access.

Why do we need an Elastic IP?

Because the application needs a stable public endpoint.

Why do we need ECR?

Because the application images need a private registry.

Why do we need Terraform state?

Because Terraform must track the infrastructure it manages.

Why do we need a Terraform plan?

Because infrastructure changes should be reviewed before
they are applied.

Why do we need Kubernetes?

Because we want to learn container orchestration,
service discovery, deployments, storage, and application
management.

Every resource should have a clear purpose.

### Concepts practiced in this milestone

| Concept | What this milestone demonstrates |
|---|---|
| Infrastructure as Code | Describe infrastructure in reviewable configuration |
| Terraform provider | Connect Terraform to AWS |
| Resources and data sources | Distinguish managed infrastructure from lookups |
| Variables and outputs | Parameterize configuration and expose useful values |
| Terraform state | Track the relationship between configuration and resources |
| Execution plan | Review proposed changes before applying them |
| VPC and subnet | Place compute resources within AWS networking |
| ECR | Store container images in a private registry |
| IAM user and role | Give CI and EC2 distinct AWS identities |
| Trust and permission policies | Separate who can assume an identity from what it can do |
| SSH keys | Authenticate a user and verify a remote host |
| Security Group | Control instance network traffic |
| EC2 and EBS | Provide compute and root storage |
| Elastic IP | Keep a stable public address for the instance |
| User data | Bootstrap an instance during initialization |
| Git | Review and version-control infrastructure changes |

## 23. FINAL SUMMARY

We have completed the first major AWS infrastructure
provisioning stage of TaskFlow.

We used Terraform to describe and provision the AWS resources.

We created:

- Two private ECR repositories.
- A dedicated IAM user for CI.
- An IAM policy for ECR operations.
- An IAM role for EC2.
- An EC2 instance profile.
- An SSH key-pair resource.
- A Security Group.
- An Ubuntu EC2 instance.
- An Elastic IP.

We initialized Terraform, validated the configuration,
reviewed the execution plan, applied the infrastructure,
verified AWS resources, troubleshot SSH access, and pushed
the infrastructure code to GitHub.

We also learned the difference between:

- Terraform resources and data sources.
- IAM users and IAM roles.
- IAM roles and instance profiles.
- SSH private keys and public keys.
- SSH client keys and host keys.
- ECR tags and image digests.
- Terraform configuration and Terraform state.
- Terraform plan and Terraform apply.
- Mutable and immutable image tags.
- EC2 root storage and future Kubernetes persistent storage.

The next priority is credential rotation and security
verification.

After that, we will install k3s and begin deploying
the TaskFlow application to Kubernetes.

The goal is to understand every component, not merely
make the deployment work.

Our learning process remains:

```text
UNDERSTAND
    |
    v
DESIGN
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
VERIFY
    |
    v
DOCUMENT
```


One milestone at a time.
Do not move forward until the current milestone has
been tested and verified.