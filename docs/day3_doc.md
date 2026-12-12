# TaskFlow — AWS Infrastructure with Terraform

> **Milestone:** M2 — AWS Infrastructure Provisioning  
> **Region:** `ap-southeast-2` (Sydney)  
> **Stack:** Terraform, AWS, EC2, ECR, IAM  
> **Environment:** Windows PowerShell  
> **Status:** Infrastructure provisioned; credential rotation required before proceeding.

---

## 1. What Are We Building?

We are preparing the AWS infrastructure required to host TaskFlow, our full-stack application.

TaskFlow consists of:

| Component | Technology |
|---|---|
| Frontend | React + Vite + Nginx |
| Backend | Python + FastAPI |
| Database | PostgreSQL + Psycopg 3 |

Our target architecture is:

```text
              Developer
                  |
                  v
             GitHub Repo
                  |
                  v
           GitHub Actions
                  |
                  v
             Amazon ECR
             /         \
       Frontend       Backend
         Image         Image
             \         /
                  |
                  v
              AWS EC2
              Ubuntu
                  |
                  v
                 k3s
                  |
          Kubernetes Cluster
             /    |    \
        Frontend Backend PostgreSQL
           Pod     Pod      Pod
```

**What we have completed:**

- Created two private ECR repositories.
- Created an IAM user for GitHub Actions.
- Created an IAM role for EC2.
- Created an EC2 instance profile.
- Created an SSH key-pair resource.
- Created an EC2 Security Group.
- Provisioned an Ubuntu EC2 instance.
- Allocated and associated an Elastic IP.
- Installed AWS CLI through EC2 user data.
- Successfully verified SSH access.

**What we have NOT completed:**

- k3s installation.
- Kubernetes configuration.
- PostgreSQL deployment.
- Application deployment.
- Docker image publishing.
- GitHub Actions CI/CD.

---

## 2. Understanding the Terraform Architecture

Before examining the code, understand what each AWS resource does.

| AWS resource | Purpose |
|---|---|
| ECR | Stores our Docker images |
| IAM CI user | Allows GitHub Actions to access AWS |
| IAM CI policy | Defines ECR permissions for CI |
| IAM EC2 role | Gives EC2 permission to pull images |
| Instance profile | Attaches the IAM role to EC2 |
| Key pair | Enables SSH authentication |
| Security Group | Controls network traffic |
| EC2 | Runs our future k3s cluster |
| Elastic IP | Provides a stable public IP |

An important architectural decision is that GitHub Actions and EC2 use different AWS identities.

```text
GitHub Actions
      |
      v
   IAM User
      |
      v
  ECR Push


EC2 Instance
      |
      v
 Instance Profile
      |
      v
    IAM Role
      |
      v
   ECR Pull
```

This separation follows the principle of least privilege: each identity receives permissions for its own job.

---

## 3. Terraform Project Structure

Our Terraform directory follows this structure:

```text
terraform/
│
├── main.tf
├── variables.tf
├── outputs.tf
├── terraform.tfvars
├── terraform.tfvars.example
├── .terraform.lock.hcl
├── .gitignore
│
├── .terraform/
├── terraform.tfstate
└── tfplan
```

| File | Responsibility |
|---|---|
| `main.tf` | AWS infrastructure definitions |
| `variables.tf` | Input variable declarations |
| `outputs.tf` | Values Terraform exposes after provisioning |
| `terraform.tfvars` | Actual local configuration values |
| `terraform.tfvars.example` | Safe configuration template |
| `.terraform.lock.hcl` | Locks provider versions |
| `.gitignore` | Excludes sensitive and generated files |
| `.terraform/` | Downloaded Terraform providers |
| `terraform.tfstate` | Tracks managed infrastructure |
| `tfplan` | Saved execution plan |

**Git rule:**

Commit `.tf` files, `.gitignore`, `.terraform.lock.hcl`, and the example variable file.

Never commit Terraform state, real variable files, saved plans, or private SSH keys.

---

# 4. Understanding Our Terraform Code

This is the most important section of the milestone.

We will examine the actual configuration in logical groups rather than treating `main.tf` as one enormous block.

## 4.1 Terraform and AWS Provider

### Code

```hcl
terraform {
  required_version = ">= 1.5"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
}

provider "aws" {
  region = var.region
}
```

### Explanation

**1. Terraform version**

```hcl
required_version = ">= 1.5"
```

This specifies the minimum Terraform version required to run our configuration.

**2. AWS provider**

```hcl
aws = {
  source  = "hashicorp/aws"
  version = "~> 5.0"
}
```

Terraform uses providers to communicate with external platforms.

Here, the AWS provider allows Terraform to create and manage AWS resources.

The `~> 5.0` constraint permits compatible 5.x releases.

Our initialized project selected AWS provider version `5.100.0`, recorded in the lock file.

**3. AWS region**

```hcl
provider "aws" {
  region = var.region
}
```

This tells Terraform which AWS region to use.

Our region is:

```text
ap-southeast-2
```

This is the Sydney region.

**Remember:** AMI IDs are region-specific. Always verify that the Ubuntu AMI belongs to the selected region.

---

## 4.2 Variables

Our configuration uses variables instead of hardcoding every value inside `main.tf`.

### Example: variables.tf

```hcl
variable "region" {
  type    = string
  default = "ap-southeast-2"
}

variable "project" {
  type    = string
  default = "taskflow"
}

variable "instance_type" {
  type    = string
  default = "t3.small"
}

variable "ubuntu_ami" {
  type = string
}

variable "ssh_public_key" {
  type = string
}
```

### Explanation

A variable is an input that can be reused throughout Terraform configuration.

For example:

```hcl
name = "${var.project}-backend"
```

If:

```hcl
project = "taskflow"
```

Terraform evaluates the expression as:

```text
taskflow-backend
```

This makes naming consistent across resources.

### Example: terraform.tfvars

```hcl
region         = "ap-southeast-2"
project        = "taskflow"
instance_type  = "t3.small"
ubuntu_ami     = "YOUR_VERIFIED_UBUNTU_AMI_ID"
ssh_public_key = "YOUR_NEW_PUBLIC_SSH_KEY"
```

This file contains actual configuration values and should remain local.

The SSH public key is safe to provide to AWS, but its corresponding private key must remain protected on your computer.

**Why did we manually provide the Ubuntu AMI?**

Our AWS account's Service Control Policy restricted `ec2:DescribeImages`.

Consequently, we obtained the AMI ID separately instead of using Terraform to search the Ubuntu AMI catalogue.

The trade-off is that we must manually verify and update the AMI when necessary.

---

## 4.3 AWS Networking — VPC and Subnets

### Code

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

### Explanation

First, understand the difference between a resource and a data source.

| Resource | Data source |
|---|---|
| Creates or manages infrastructure | Reads existing infrastructure |
| Example: EC2 instance | Example: existing VPC |

**VPC:**

A Virtual Private Cloud is our logically isolated network inside AWS.

```hcl
data "aws_vpc" "default"
```

This looks up the existing default VPC.

It does not create a new VPC.

**Subnets:**

A subnet is a smaller network inside a VPC.

```hcl
data "aws_subnets" "default"
```

This retrieves the subnets associated with the default VPC.

The filter:

```hcl
filter {
  name   = "vpc-id"
  values = [data.aws_vpc.default.id]
}
```

means:

Find the subnets whose VPC ID matches our default VPC.

Later, our EC2 resource uses:

```hcl
subnet_id = data.aws_subnets.default.ids[0]
```

This selects the first subnet returned.

It is acceptable for this learning environment, but a more deliberate production configuration should select a specific subnet and Availability Zone.

---

## 4.4 Amazon ECR — Container Image Registry

### Code

```hcl
resource "aws_ecr_repository" "backend" {
  name                 = "${var.project}-backend"
  image_tag_mutability = "MUTABLE"

  image_scanning_configuration {
    scan_on_push = true
  }

  tags = {
    Name = "${var.project}-backend"
  }
}

resource "aws_ecr_repository" "frontend" {
  name                 = "${var.project}-frontend"
  image_tag_mutability = "MUTABLE"

  image_scanning_configuration {
    scan_on_push = true
  }

  tags = {
    Name = "${var.project}-frontend"
  }
}
```

### Explanation

ECR stands for Elastic Container Registry.

It is AWS's managed private Docker image registry.

We create two separate repositories:

```text
taskflow-backend
taskflow-frontend
```

**Why two repositories?**

Our frontend and backend are separate applications with separate Docker images.

They should be built and deployed independently.

**Understanding image tag mutability:**

```hcl
image_tag_mutability = "MUTABLE"
```

A mutable tag can point to a different image after another push.

Example:

```text
taskflow-backend:latest
```

We can push a new image using the same tag.

For stronger release management, we should eventually use immutable release tags and commit-SHA-based image tags.

**Image scanning:**

```hcl
scan_on_push = true
```

Requests ECR basic image scanning when an image is pushed.

This helps identify known vulnerabilities in image packages.

It does not replace our planned Trivy scanning in GitHub Actions.

**Important:** Creating an ECR repository does not upload a Docker image. Image building and publishing are separate CI tasks.

---

## 4.5 IAM — GitHub Actions Identity

### Code

```hcl
resource "aws_iam_user" "ci" {
  name = "${var.project}-ci"

  tags = {
    Name = "${var.project}-ci"
  }
}
```

### Explanation

This creates an IAM user named:

```text
taskflow-ci
```

Its purpose is to provide an AWS identity for GitHub Actions.

GitHub Actions will eventually use this identity to authenticate to AWS and push images to ECR.

**Why not use our personal AWS user?**

CI/CD should have its own identity with only the permissions needed for its job.

This avoids giving automation unnecessary access to our personal AWS account permissions.

---

## 4.6 IAM Policy — What Can GitHub Actions Do?

### Code

```hcl
resource "aws_iam_policy" "ci" {
  name = "${var.project}-ci-policy"

  policy = jsonencode({
    Version = "2012-10-17"

    Statement = [{
      Effect = "Allow"

      Action = [
        "ecr:GetAuthorizationToken",
        "ecr:BatchCheckLayerAvailability",
        "ecr:GetDownloadUrlForLayer",
        "ecr:BatchGetImage",
        "ecr:PutImage",
        "ecr:InitiateLayerUpload",
        "ecr:UploadLayerPart",
        "ecr:CompleteLayerUpload"
      ]

      Resource = "*"
    }]
  })
}
```

### Explanation

An IAM policy defines which AWS operations an identity is allowed to perform.

Our policy grants ECR permissions.

Some important actions:

| Action | Purpose |
|---|---|
| `ecr:GetAuthorizationToken` | Obtain an ECR login token |
| `ecr:PutImage` | Publish an image |
| `ecr:InitiateLayerUpload` | Start uploading image layers |
| `ecr:UploadLayerPart` | Upload image layer data |
| `ecr:CompleteLayerUpload` | Complete a layer upload |

**Understanding Resource:**

```hcl
Resource = "*"
```

This means the policy is not restricted to particular repository ARNs.

It is broader than necessary.

A better implementation should:

- Keep `ecr:GetAuthorizationToken` on `Resource = "*"`.
- Restrict image operations to our backend and frontend ECR repository ARNs.

We should improve this before treating the configuration as production-ready.

### Attach the policy

```hcl
resource "aws_iam_user_policy_attachment" "ci" {
  user       = aws_iam_user.ci.name
  policy_arn = aws_iam_policy.ci.arn
}
```

This connects the IAM policy to the IAM user.

Without the attachment, creating the policy alone does not grant those permissions to our CI user.

---

## 4.7 IAM Access Key — GitHub Authentication

### Code

```hcl
resource "aws_iam_access_key" "ci" {
  user = aws_iam_user.ci.name
}
```

### Explanation

This creates an AWS access key for the CI IAM user.

An access key contains two values:

```text
AWS_ACCESS_KEY_ID
AWS_SECRET_ACCESS_KEY
```

GitHub Actions will use these credentials through repository secrets.

The planned GitHub secrets are:

```text
AWS_ACCESS_KEY_ID
AWS_SECRET_ACCESS_KEY
```

**Important security detail:**

Terraform manages this access key.

Its secret value can be stored inside Terraform state, even if an output is marked sensitive.

Therefore:

- Never commit Terraform state.
- Never expose secret outputs.
- Protect access to the Terraform working directory.
- Rotate exposed credentials.

We must rotate the previously exposed key before continuing.

A safer rotation process is to create a replacement key while respecting AWS's two-access-key-per-user limit, update GitHub secrets, verify authentication, and only then deactivate and delete the old key.

Coordinate the replacement with Terraform state. Do not manually delete a key without reconciling Terraform's resource tracking.

---

## 4.8 IAM Role — Permissions for EC2

GitHub Actions and EC2 have different responsibilities.

GitHub Actions pushes images.

EC2 pulls images.

We therefore create a separate IAM role for EC2.

### Step 1: Trust policy

```hcl
data "aws_iam_policy_document" "ec2_assume" {
  statement {
    effect  = "Allow"
    actions = ["sts:AssumeRole"]

    principals {
      type        = "Service"
      identifiers = ["ec2.amazonaws.com"]
    }
  }
}
```

### Explanation

This defines who is allowed to assume the role.

Our trusted principal is:

```text
ec2.amazonaws.com
```

In simple terms:

We are allowing the EC2 service to use this IAM role.

This is called a trust policy.

It answers:

**Who can assume this role?**

It does not define the role's actual AWS permissions.

### Step 2: Create the IAM role

```hcl
resource "aws_iam_role" "ec2" {
  name               = "${var.project}-ec2"
  assume_role_policy = data.aws_iam_policy_document.ec2_assume.json

  tags = {
    Name = "${var.project}-ec2"
  }
}
```

This creates:

```text
taskflow-ec2
```

The role uses the trust policy we defined above.

### Step 3: Attach ECR read permissions

```hcl
resource "aws_iam_role_policy_attachment" "ec2_ecr" {
  role       = aws_iam_role.ec2.name
  policy_arn = "arn:aws:iam::aws:policy/AmazonEC2ContainerRegistryReadOnly"
}
```

This attaches the AWS-managed policy:

```text
AmazonEC2ContainerRegistryReadOnly
```

It gives EC2 the permissions needed to authenticate to ECR and pull images.

### Step 4: Create an instance profile

```hcl
resource "aws_iam_instance_profile" "ec2" {
  name = "${var.project}-ec2"
  role = aws_iam_role.ec2.name
}
```

### Explanation

An instance profile is the mechanism used to attach an IAM role to an EC2 instance.

Remember the distinction:

| Concept | Meaning |
|---|---|
| IAM role | Defines identity and permissions |
| Trust policy | Defines who can assume the role |
| Permission policy | Defines what the role can do |
| Instance profile | Attaches the role to EC2 |

Later, our EC2 resource references:

```hcl
iam_instance_profile = aws_iam_instance_profile.ec2.name
```

EC2 can then receive temporary AWS credentials through instance metadata.

We do not need to store permanent AWS access keys on the EC2 machine.

---

## 4.9 SSH Key Pair

### Code

```hcl
resource "aws_key_pair" "ci" {
  key_name   = "${var.project}-key"
  public_key = var.ssh_public_key

  tags = {
    Name = "${var.project}-key"
  }
}
```

### Explanation

This registers our SSH public key with AWS.

The key pair consists of:

```text
Public key  → AWS / EC2
Private key → Developer's local machine
```

We connect to Ubuntu using the private key.

Generate a fresh Ed25519 key pair in PowerShell:

```powershell
ssh-keygen -t ed25519 -f .\taskflow-key
```

The command will prompt for a passphrase. A strong passphrase is recommended.

Display the public key:

```powershell
Get-Content .\taskflow-key.pub
```

Derive the public key from the private key:

```powershell
ssh-keygen -y -f .\taskflow-key
```

The derived public key should match the `.pub` file.

**Important:** Our previously exposed private key must never be reused.

Also, replacing an AWS key-pair resource does not automatically update `authorized_keys` on an already-running EC2 instance. We must install the new public key on the existing host or recreate the instance after checking for important data.

---

## 4.10 Security Group — Network Firewall

### Code

```hcl
resource "aws_security_group" "node" {
  name        = "${var.project}-node"
  description = "TaskFlow node - HTTP + SSH"
  vpc_id      = data.aws_vpc.default.id

  ingress {
    description = "HTTP from internet"
    from_port   = 80
    to_port     = 80
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  ingress {
    description = "SSH from GitHub runners"
    from_port   = 22
    to_port     = 22
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  egress {
    description = "All outbound"
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Name = "${var.project}-node"
  }
}
```

### Explanation

A Security Group is a virtual firewall attached to AWS resources.

It controls inbound and outbound network traffic.

**Inbound rules:**

| Port | Protocol | Purpose |
|---|---|---|
| 80 | TCP | Future frontend HTTP access |
| 22 | TCP | SSH access to Ubuntu |

**Outbound rule:**

```hcl
from_port = 0
to_port   = 0
protocol  = "-1"
```

This permits all outbound traffic.

We need outbound connectivity for:

- Ubuntu package installation.
- AWS CLI installation.
- k3s installation.
- ECR authentication and image pulls.

**What does `0.0.0.0/0` mean?**

It represents all IPv4 addresses.

Our SSH rule therefore exposes port 22 to the public internet.

This was a documented learning-environment trade-off because GitHub-hosted runner IP addresses can change.

For production, prefer:

- AWS Systems Manager Session Manager.
- A controlled runner with static egress IP.
- Restricted SSH source CIDRs.

Do not assume the Terraform configuration has disabled SSH password authentication. Verify the effective SSH server configuration on Ubuntu.

---

## 4.11 EC2 — Our Ubuntu Server

### Code

```hcl
resource "aws_instance" "node" {
  ami                    = var.ubuntu_ami
  instance_type          = var.instance_type
  key_name               = aws_key_pair.ci.key_name
  subnet_id              = data.aws_subnets.default.ids[0]
  vpc_security_group_ids = [aws_security_group.node.id]
  iam_instance_profile   = aws_iam_instance_profile.ec2.name

  root_block_device {
    volume_size = 20
    volume_type = "gp3"
  }

  user_data = <<-EOF
    #!/bin/bash
    set -e

    apt-get update -y
    apt-get install -y curl unzip

    cd /tmp

    curl -sSL "https://awscli.amazonaws.com/awscli-exe-linux-x86_64.zip" \
      -o awscliv2.zip

    unzip -q awscliv2.zip

    ./aws/install

    cd /

    rm -rf /tmp/aws /tmp/awscliv2.zip
  EOF

  tags = {
    Name = "${var.project}-node"
  }
}
```

### Explanation

This is the main compute resource.

It creates our Ubuntu virtual machine on AWS.

**1. AMI**

```hcl
ami = var.ubuntu_ami
```

AMI stands for Amazon Machine Image.

It determines the operating system and initial software environment of our instance.

We provide the Ubuntu AMI ID through a variable.

**2. Instance type**

```hcl
instance_type = var.instance_type
```

Our instance type:

```text
t3.small
```

Approximate resources:

```text
2 vCPUs
2 GiB RAM
```

This is sufficient for learning a lightweight single-node k3s environment, provided we keep workloads small.

**3. SSH key**

```hcl
key_name = aws_key_pair.ci.key_name
```

This connects our previously created AWS key-pair resource to the EC2 instance.

**4. Subnet**

```hcl
subnet_id = data.aws_subnets.default.ids[0]
```

Places the instance inside the first subnet returned by our subnet data source.

**5. Security Group**

```hcl
vpc_security_group_ids = [aws_security_group.node.id]
```

Attaches our network firewall.

**6. IAM instance profile**

```hcl
iam_instance_profile = aws_iam_instance_profile.ec2.name
```

Attaches the EC2 IAM role through its instance profile.

This is how EC2 receives permissions to pull images from ECR.

**7. Root storage**

```hcl
root_block_device {
  volume_size = 20
  volume_type = "gp3"
}
```

Creates a 20 GB gp3 EBS root volume.

EBS provides persistent block storage for EC2.

Our future k3s local-path storage may use this disk.

Be careful when replacing or terminating the instance because locally stored PostgreSQL data could be lost.

**8. User data**

```hcl
user_data = <<-EOF
...
EOF
```

User data is a bootstrap script executed during initial instance initialization.

Our script:

1. Updates Ubuntu package information.
2. Installs curl and unzip.
3. Downloads AWS CLI v2.
4. Extracts the installation package.
5. Installs AWS CLI.
6. Removes temporary installation files.

The important detail:

**This script installs AWS CLI, not k3s.**

We will install k3s in the next milestone.

The script also assumes an x86-64 Ubuntu AMI, so the AMI architecture must match the installer architecture.

---

## 4.12 Elastic IP — Stable Public Address

### Code

```hcl
resource "aws_eip" "node" {
  instance = aws_instance.node.id
  domain   = "vpc"

  tags = {
    Name = "${var.project}-node-eip"
  }
}
```

### Explanation

An Elastic IP is a static public IPv4 address allocated to our AWS account.

Why do we need one?

A normal automatically assigned public IP can change when an instance is stopped and started.

An Elastic IP gives us a stable public endpoint.

The important reference is:

```hcl
instance = aws_instance.node.id
```

This associates the Elastic IP with the EC2 instance.

Terraform understands this reference and creates the dependency automatically.

Our final access path becomes:

```text
Internet
   |
   v
Elastic IP
   |
   v
Security Group
   |
   v
EC2 Instance
   |
   v
Future k3s Services
```

The Elastic IP is not a load balancer or health check. The application must still be running and the network rules must permit access.

---

# 5. How Terraform Understands Dependencies

Terraform does not simply execute resource blocks from top to bottom.

It builds a dependency graph.

For example:

```hcl
iam_instance_profile = aws_iam_instance_profile.ec2.name
```

This tells Terraform that the EC2 instance depends on the instance profile.

Likewise:

```hcl
vpc_id = data.aws_vpc.default.id
```

The Security Group depends on the VPC lookup.

Our simplified dependency graph:

```mermaid
flowchart TD
    VPC[Default VPC] --> SUBNET[Default Subnets]
    VPC --> SG[Security Group]
    KEY[SSH Key Pair] --> EC2[EC2 Instance]
    SUBNET --> EC2
    SG --> EC2
    ROLE[IAM Role] --> PROFILE[Instance Profile]
    PROFILE --> EC2
    EC2 --> EIP[Elastic IP Association]
```

This is why resource references are important.

Terraform uses them to determine which resources must exist before others can be created.

---

# 6. Terraform Commands — Our Actual Workflow

The Terraform lifecycle we followed:

```text
Write Configuration
        |
        v
terraform fmt
        |
        v
terraform init
        |
        v
terraform validate
        |
        v
terraform plan
        |
        v
Review Plan
        |
        v
terraform apply
        |
        v
Verify AWS
```

| Command | Purpose |
|---|---|
| `terraform fmt` | Format HCL files |
| `terraform init` | Initialize Terraform and download providers |
| `terraform validate` | Check configuration validity |
| `terraform plan` | Preview proposed infrastructure changes |
| `terraform show tfplan` | Inspect a saved plan |
| `terraform apply tfplan` | Apply the reviewed saved plan |
| `terraform output` | Display configured outputs |
| `terraform state list` | List tracked resources |
| `terraform state show ADDRESS` | Inspect one tracked resource |

### Commands we executed

**1. Format**

```powershell
terraform fmt
```

**2. Initialize**

```powershell
terraform init
```

**3. Validate**

```powershell
terraform validate
```

**4. Generate saved plan**

```powershell
terraform plan -out=tfplan
```

**5. Review plan**

```powershell
terraform show tfplan
```

**6. Apply**

```powershell
terraform apply tfplan
```

**7. Verify tracked resources**

```powershell
terraform state list
```

Our initial successful plan reported:

```text
13 to add
0 to change
0 to destroy
```

We reviewed the plan before applying it.

**Important:** A successful apply does not prove that the application is deployed or that k3s is working.

---

# 7. Troubleshooting — What Went Wrong?

This section records the actual problems we encountered.

### Problem 1: Terraform provider missing

**Symptom:**

Terraform validation failed because the required provider had not been initialized.

**Cause:**

The working directory had not completed Terraform initialization.

**Solution:**

```powershell
terraform init
terraform validate
```

**Lesson:** Initialize the working directory before validating the configuration.

### Problem 2: Missing SSH public-key variable

**Symptom:**

Terraform requested the `ssh_public_key` variable during planning.

**Cause:**

The required variable had not been supplied.

**Solution:**

Generate an SSH key pair and provide the public key through `terraform.tfvars`.

### Problem 3: SSH Permission denied

**Symptom:**

```text
Permission denied (publickey)
```

**Cause:**

The SSH key configuration did not match the public key installed on the EC2 instance.

**Solution:**

We generated a replacement key pair and verified the relationship between the public and private keys.

Useful verification:

```powershell
ssh-keygen -y -f .\taskflow-key
```

### Problem 4: SSH host identification changed

**Symptom:**

SSH warned that the remote host identification had changed.

**Cause:**

The EC2 instance had been recreated, resulting in a different SSH host key.

Our Windows machine still remembered the previous host key.

**Solution:**

After verifying that the replacement instance was legitimate:

```powershell
ssh-keygen -R EC2_PUBLIC_IP
```

Then connect again:

```powershell
ssh -i .\taskflow-key ubuntu@EC2_PUBLIC_IP
```

**Remember:** SSH client keys authenticate the user. SSH host keys help verify the server.

### Problem 5: PowerShell command differences

Some Linux commands are not standard PowerShell commands.

| Linux | PowerShell |
|---|---|
| `touch` | `New-Item -ItemType File` |
| `cat` | `Get-Content` |
| `grep` | `Select-String` |
| `rm` | `Remove-Item` |
| `ls` | `Get-ChildItem` |
| `pwd` | `Get-Location` |

---

# 8. Verify the Infrastructure

We should verify both Terraform state and the actual AWS resources.

### Check Terraform resources

```powershell
terraform state list
```

### Check ECR repositories

```powershell
aws ecr describe-repositories --region ap-southeast-2
```

### Check running EC2 instances

```powershell
aws ec2 describe-instances `
  --region ap-southeast-2 `
  --filters "Name=instance-state-name,Values=running"
```

### Check AWS CLI on EC2

After SSH connection:

```bash
aws --version
```

### Connect to EC2

```powershell
ssh -i .\taskflow-key ubuntu@EC2_PUBLIC_IP
```

### Verify Linux

```bash
uname -a
```

```bash
free -h
```

```bash
df -h
```

These commands help us inspect the operating system, available memory, and disk usage.

---

# 9. Security — Mandatory Before M3

<mark>Both credentials exposed during the previous terminal walkthrough must be treated as compromised.</mark>

Do not proceed to the next milestone until the following work is complete.

## 9.1 AWS access key rotation

Our Terraform resource:

```hcl
resource "aws_iam_access_key" "ci" {
  user = aws_iam_user.ci.name
}
```

manages the CI user's access key.

Required steps:

1. Create a replacement key, respecting AWS's maximum of two active keys per IAM user.
2. Update GitHub repository secrets:
   - `AWS_ACCESS_KEY_ID`
   - `AWS_SECRET_ACCESS_KEY`
3. Verify that GitHub Actions can authenticate using the replacement.
4. Deactivate the exposed key.
5. Confirm that the new key works.
6. Delete the old key.
7. Reconcile Terraform state with the replacement key.

Do not simply delete the old key and assume Terraform will understand the replacement.

## 9.2 SSH key rotation

Generate a completely new SSH key pair.

```powershell
ssh-keygen -t ed25519 -f .\taskflow-key
```

Then:

1. Update the Terraform `ssh_public_key` variable.
2. Install the new public key on the EC2 user's `authorized_keys`, or recreate the instance after checking for important data.
3. Test SSH using the new private key.
4. Remove the old public key from `authorized_keys`.
5. Verify the effective SSH configuration.

**Important:** Updating `aws_key_pair` does not automatically update `authorized_keys` on an existing EC2 instance.

## 9.3 Git security verification

Our `.gitignore` should contain:

```gitignore
.terraform/
*.tfstate
*.tfstate.*
*.tfvars
*.tfplan
tfplan
crash.log

!terraform.tfvars.example
```

We should commit:

```text
.terraform.lock.hcl
```

Check Git tracking:

```powershell
git ls-files
```

Check potentially sensitive tracked files:

```powershell
git ls-files | Select-String "tfvars$|tfstate|tfplan|taskflow-key"
```

Review Git history too. Removing a credential from the latest commit does not make an exposed credential safe again.

Rotate exposed secrets even if they have been removed from Git history.

---

# 10. Milestone Status

| Task | Status |
|---|---|
| Terraform initialization | Completed |
| Terraform formatting | Completed |
| Terraform validation | Completed |
| Terraform plan review | Completed |
| Terraform apply | Completed |
| ECR repositories | Created |
| IAM CI user and policy | Created |
| EC2 IAM role | Created |
| EC2 instance profile | Created |
| SSH key-pair resource | Created |
| Security Group | Created |
| EC2 instance | Running |
| Elastic IP | Associated |
| AWS CLI on EC2 | Verified |
| SSH access | Previously verified |
| AWS access key rotation | Required |
| SSH key rotation | Required |
| Git security review | Required |

---

# 11. Next Milestone — M3: Install k3s

After completing the security checklist, we will move to Kubernetes.

Our next objective is to install k3s on the existing Ubuntu EC2 instance.

Planned tasks:

1. Connect to EC2 using the new SSH key.
2. Verify system resources.
3. Install k3s.
4. Disable the default Traefik ingress controller.
5. Configure kubectl access.
6. Verify the Kubernetes node.
7. Test basic Kubernetes workloads.

The expected result:

```text
NAME             STATUS   ROLES
ip-xxx           Ready    control-plane,master
```

The exact node name will depend on the EC2 hostname.

We will use this single-node cluster to deploy TaskFlow.

### Upcoming Kubernetes resources

| Component | Kubernetes resource |
|---|---|
| PostgreSQL | StatefulSet |
| PostgreSQL networking | Headless Service |
| PostgreSQL storage | PVC |
| Backend | Deployment |
| Backend networking | ClusterIP Service |
| Frontend | Deployment |
| Frontend networking | LoadBalancer Service |
| Configuration | ConfigMaps and Secrets |

The frontend will eventually communicate with the backend through:

```text
http://backend:8000
```

PostgreSQL will use persistent storage, but the planned local-path storage is tied to the EC2 node. Database backups are therefore essential.

---

# 12. Important Lessons from M2

| Concept | What we learned |
|---|---|
| Terraform provider | Connects Terraform to AWS |
| Resource | Creates or manages infrastructure |
| Data source | Reads existing infrastructure |
| Variables | Makes configuration reusable |
| Terraform state | Tracks managed resources |
| Terraform plan | Previews changes |
| VPC | Provides an isolated AWS network |
| Subnet | Divides a VPC into network segments |
| Security Group | Controls network traffic |
| ECR | Stores Docker images |
| IAM user | Provides an identity for CI |
| IAM role | Provides temporary permissions to EC2 |
| Instance profile | Attaches a role to EC2 |
| SSH key pair | Enables key-based server authentication |
| EC2 | Provides compute capacity |
| EBS | Provides block storage |
| Elastic IP | Provides a stable public IP |
| User data | Bootstraps an EC2 instance |

---

## Final Summary

We have successfully completed the initial AWS infrastructure provisioning for TaskFlow using Terraform.

The infrastructure is ready for the next stage, but security cleanup remains mandatory.

Our next objective is not to create more AWS resources.

It is to secure what we have already created, verify the environment, and install k3s.

**Our learning approach remains:**

```text
UNDERSTAND
    ↓
READ THE CODE
    ↓
IMPLEMENT
    ↓
TEST
    ↓
TROUBLESHOOT
    ↓
VERIFY
    ↓
DOCUMENT
```

One milestone at a time. We should understand why every resource exists before moving forward.