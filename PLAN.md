# Project Name: Automated Application Deployment with Docker & GitHub Actions

# Description:
# Build and deploy a containerized FastAPI task-management application
# with PostgreSQL using Docker and Docker Compose.
#
# Implement an automated CI/CD pipeline using GitHub Actions that:
# 1. Runs automated tests whenever code is pushed to GitHub.
# 2. Builds a Docker image of the FastAPI application.
# 3. Scans the Docker image for security vulnerabilities.
# 4. Pushes the image to Docker Hub.
# 5. Connects to a remote Ubuntu server using SSH.
# 6. Deploys the latest application version using Docker Compose.
#
# Configure Nginx as a reverse proxy to route incoming HTTP traffic
# to the FastAPI application.
#
# Key Technologies:
# Linux (Ubuntu), Git, GitHub, FastAPI, PostgreSQL, Docker,
# Docker Compose, GitHub Actions, Docker Hub, Nginx, and SSH.
#
# Main Learning Objectives:
# - Linux server administration
# - Git version control
# - Backend application deployment
# - Docker containerization
# - Container networking and persistent storage
# - CI/CD pipeline automation
# - Environment variables and secrets management
# - Container image security scanning
# - SSH-based remote deployment
# - Nginx reverse proxy configuration
# - Application troubleshooting and deployment management
#
# Final Goal:
# Create a working automated deployment workflow where every
# successful push to GitHub triggers testing, Docker image building,
# image publishing, and deployment to a remote Ubuntu server.