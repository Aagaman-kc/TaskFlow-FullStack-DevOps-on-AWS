output "ecr_backend_url" {
  description = "ECR repository URL for backend images"
  value       = aws_ecr_repository.backend.repository_url
}

output "ecr_frontend_url" {
  description = "ECR repository URL for frontend images"
  value       = aws_ecr_repository.frontend.repository_url
}

output "ec2_public_ip" {
  description = "Elastic IP of the k3s node"
  value       = aws_eip.node.public_ip
}

output "ci_access_key_id" {
  description = "AWS access key ID for GitHub Actions CI"
  value       = aws_iam_access_key.ci.id
  sensitive   = true
}

output "ci_secret_access_key" {
  description = "AWS secret access key for GitHub Actions CI"
  value       = aws_iam_access_key.ci.secret
  sensitive   = true
}