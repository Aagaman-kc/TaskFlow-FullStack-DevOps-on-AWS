variable "region" {
  description = "SCP-locked. Regional services fail outside ap-southeast-2"
  type        = string
  default     = "ap-southeast-2"
}

variable "project" {
  # Prefix for all resource names
  description = "Prefix for all resource names"
  type        = string
  default     = "taskflow"
}

variable "instance_type" {
  # Free-tier eligible. 2 vCPU, 2 GiB RAM
  description = "EC2 instance type. Free-tier eligible is t3.small."
  type        = string
  default     = "t3.small"
}


# Ubuntu 22.04 LTS x86_64, Canonical, built 2026-12-05.

# Hardcoded for reproducibility. DescribeImages works via CLI but not used in Terraform.

# Update manually when changing region or Ubuntu version.
variable "ubuntu_ami" {
  description = "Ubuntu 22.04 LTS x86_64 AMI ID. Hardcoded for reproducibility."
  type        = string
  default     = "ami-0f40b90b00456ec76"
}

# Full contents of ~/.ssh/taskflow-key.pub. Passed via terraform.tfvars (gitignored)
variable "ssh_public_key" {
  description = "Full contents of ~/.ssh/taskflow-key.pub. No default — must be provided."
  type        = string
}