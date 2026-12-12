# M6 — Continuous Deployment (CD) to Kubernetes

## 1. Introduction

In M5, we implemented Continuous Integration (CI) using GitHub Actions. The workflow automatically tested the backend, built Docker images, scanned them with Trivy, and pushed successful images to Amazon Elastic Container Registry (ECR).

However, pushing images to ECR does not automatically update the application running on our EC2 Kubernetes cluster.

M6 adds **Continuous Deployment (CD)** to solve this.

After the `build-and-push` job succeeds on the `main` branch, a third job named `deploy` automatically:

1. Connects to EC2 using SSH.
2. Refreshes the Kubernetes ECR image-pull secret.
3. Updates backend and frontend deployments with the newly built image SHA.
4. Waits for both Kubernetes rollouts to finish.
5. Tests the publicly accessible backend health endpoint.

### Updated CI/CD architecture

```text
                 Developer pushes code
                          |
                          v
                  GitHub Actions
                          |
                          v
                   TEST JOB (M5)
                 Run backend tests
                          |
                          v
                BUILD-AND-PUSH (M5)
                  Build Docker images
                          |
                          v
                    Trivy scan
                          |
                          v
                    Push to ECR
                          |
                          v
                    DEPLOY (M6)
                          |
                          v
                    SSH into EC2
                          |
                          v
               Refresh ECR pull secret
                          |
                          v
                Update Kubernetes images
                          |
                 +--------+--------+
                 |                 |
                 v                 v
             Backend           Frontend
             rollout            rollout
                 |                 |
                 +--------+--------+
                          |
                          v
                  External health check
                          |
                          v
                   Deployment verified
```

## 2. Verify GitHub Secrets and Variables

Before implementing deployment, we checked that GitHub had the credentials and configuration required by the new job.

Navigate to:

**GitHub repository → Settings → Secrets and variables → Actions**

### Repository Secrets

These values are sensitive and must be stored under the **Secrets** tab.

| Name | Purpose |
|---|---|
| `AWS_ACCESS_KEY_ID` | AWS IAM access key |
| `AWS_SECRET_ACCESS_KEY` | AWS IAM secret access key |
| `EC2_HOST` | Public IP address of the EC2 instance |
| `EC2_SSH_PRIVATE_KEY` | Private SSH key used to connect to EC2 |

### Repository Variables

These are configuration values and are stored under the **Variables** tab.

| Name | Purpose |
|---|---|
| `EC2_USER` | Linux username used for SSH |
| `AWS_REGION` | AWS deployment region |
| `ECR_BACKEND_REPO` | Backend ECR repository URL |
| `ECR_FRONTEND_REPO` | Frontend ECR repository URL |

The workflow references them differently:

```yaml
${{ secrets.EC2_HOST }}
${{ secrets.EC2_SSH_PRIVATE_KEY }}
${{ vars.EC2_USER }}
${{ vars.AWS_REGION }}
```

**Important:** GitHub Secrets and Variables are separate. Referencing a secret with `vars.*`, or a variable with `secrets.*`, can result in an empty value.

### Verify the EC2 address

The `EC2_HOST` secret must contain the current Elastic IP:

```text
13.236.229.129
```

An earlier EC2 public IP was:

```text
16.178.90.61
```

Using an outdated IP would make the SSH connection target the wrong address or fail entirely.

## 3. SSH Private Key Formatting Issue

During the first deployment attempt, we encountered an SSH private-key formatting issue.

The private key had been entered into the GitHub Secret without its required beginning and ending markers.

An OpenSSH private key has a structure similar to this:

```text
-----BEGIN OPENSSH PRIVATE KEY-----
[private key data]
-----END OPENSSH PRIVATE KEY-----
```

The actual key contains multiple lines. The beginning and ending markers are part of the key format and must not be omitted.

### Why the markers matter

SSH expects a correctly formatted private-key file. If the key is incomplete or malformed, the SSH client may fail to load it and cannot authenticate with EC2.

The GitHub Secret should contain:

- The complete private key.
- The `-----BEGIN OPENSSH PRIVATE KEY-----` line.
- All the encoded key data.
- The `-----END OPENSSH PRIVATE KEY-----` line.
- Preserved line breaks.

Do not add Markdown code fences or explanatory text around the key.

### Line endings

We also investigated normalizing the SSH key's line endings.

Windows and Linux can represent line endings differently. A key copied from a Windows environment may contain carriage-return characters (`CRLF`) where the Linux SSH client expects normal Unix line endings (`LF`).

The deployment debug step inspected:

- Byte count.
- Line count.
- First line.
- Last line.

The actual key content was masked in the GitHub Actions logs.

The successful debugging run showed:

```text
=== Byte count ===
398

=== Line count ===
7

=== First line ===
***

=== Last line ===
***
```

The masked first and last lines prevented the private-key markers from being exposed in the logs.

After correcting the GitHub Secret and normalizing the key formatting, the SSH connection worked.

**Security note:** Never print the private key in GitHub Actions logs or share it in source code. If an actual private key has been exposed, rotate it and replace the corresponding GitHub Secret. The example key material is intentionally not included in this documentation.

## 4. Add the Deploy Job

We appended a third job named `deploy` to:

```text
.github/workflows/ci-cd.yml
```

The job runs only after `build-and-push` succeeds.

```yaml
deploy:
  needs: build-and-push
  if: github.ref == 'refs/heads/main' && github.event_name == 'push'
  runs-on: ubuntu-latest

  steps:
    - name: Setup SSH
      run: |
        mkdir -p ~/.ssh
        chmod 700 ~/.ssh

        echo "${{ secrets.EC2_SSH_PRIVATE_KEY }}" > ~/.ssh/id_ed25519
        chmod 600 ~/.ssh/id_ed25519

        ssh-keyscan -H ${{ secrets.EC2_HOST }} >> ~/.ssh/known_hosts
        chmod 600 ~/.ssh/known_hosts

    - name: Refresh ECR pull secret on EC2
      run: |
        ssh -i ~/.ssh/id_ed25519 ${{ vars.EC2_USER }}@${{ secrets.EC2_HOST }} "
          TOKEN=\$(aws ecr get-login-password --region ${{ vars.AWS_REGION }})

          kubectl create secret docker-registry ecr-registry \
            --docker-server=$(echo ${{ vars.ECR_BACKEND_REPO }} | cut -d/ -f1) \
            --docker-username=AWS \
            --docker-password=\$TOKEN \
            -n taskflow \
            --dry-run=client -o yaml | kubectl apply -f -
        "

    - name: Deploy new SHA
      run: |
        ssh -i ~/.ssh/id_ed25519 ${{ vars.EC2_USER }}@${{ secrets.EC2_HOST }} "
          kubectl set image deployment/backend backend=${{ vars.ECR_BACKEND_REPO }}:${{ github.sha }} -n taskflow &&
          kubectl set image deployment/frontend frontend=${{ vars.ECR_FRONTEND_REPO }}:${{ github.sha }} -n taskflow &&
          kubectl rollout status deployment/backend -n taskflow --timeout=300s &&
          kubectl rollout status deployment/frontend -n taskflow --timeout=300s
        "

    - name: Health check
      run: |
        for i in $(seq 1 12); do
          if curl -sf "http://${{ secrets.EC2_HOST }}/health" > /dev/null; then
            echo "Health check passed"
            exit 0
          fi

          echo "Attempt $i failed, retrying in 5s..."
          sleep 5
        done

        echo "Health check failed after 60s"
        exit 1
```

## 5. Understand Each Deployment Step

### Step 1 — Setup SSH

```bash
mkdir -p ~/.ssh
chmod 700 ~/.ssh
```

Creates the SSH configuration directory and restricts access to it.

```bash
echo "${{ secrets.EC2_SSH_PRIVATE_KEY }}" > ~/.ssh/id_ed25519
chmod 600 ~/.ssh/id_ed25519
```

Writes the private key from GitHub Secrets into a file and restricts its permissions.

The `600` permission means only the file owner can read and write the key. SSH requires private keys to have appropriately restrictive permissions.

```bash
ssh-keyscan -H ${{ secrets.EC2_HOST }} >> ~/.ssh/known_hosts
```

Obtains the SSH host key presented by the EC2 server and adds it to `known_hosts`.

This avoids an interactive first-connection prompt.

**Security distinction:** `ssh-keyscan` by itself does not authenticate that the server is genuinely ours. It trusts the key obtained during that connection. For stronger protection, verify and pin the EC2 host-key fingerprint through a trusted channel.

### Step 2 — Refresh the ECR Pull Secret

This is one of the most important steps in M6.

In M4, we created a Kubernetes Docker registry secret called:

```text
ecr-registry
```

Kubernetes uses this secret to authenticate when pulling private Docker images from Amazon ECR.

However, ECR authorization tokens are temporary and normally expire after 12 hours.

That means a deployment performed later might fail if Kubernetes still has an expired token.

We therefore refresh the secret before changing the deployment images.

First, the command obtains a fresh token on EC2:

```bash
TOKEN=$(aws ecr get-login-password --region ap-southeast-2)
```

The AWS CLI uses the EC2 instance's IAM role to obtain the ECR authorization token.

The instance role already has the ECR read-only permissions needed to pull images.

Next:

```bash
kubectl create secret docker-registry ecr-registry \
  --docker-server=713168641684.dkr.ecr.ap-southeast-2.amazonaws.com \
  --docker-username=AWS \
  --docker-password="$TOKEN" \
  -n taskflow \
  --dry-run=client -o yaml | kubectl apply -f -
```

What each part does:

| Command | Explanation |
|---|---|
| `kubectl create secret docker-registry` | Generates a Docker registry Secret manifest. |
| `ecr-registry` | Name of the Kubernetes Secret. |
| `--docker-server` | ECR registry endpoint. |
| `--docker-username=AWS` | Username required by ECR Docker authentication. |
| `--docker-password` | Fresh ECR authorization token. |
| `-n taskflow` | Creates or updates the Secret in the TaskFlow namespace. |
| `--dry-run=client` | Generates the resource without immediately creating it. |
| `-o yaml` | Outputs the generated resource as YAML. |
| `kubectl apply -f -` | Reads the YAML from standard input and applies it. |

The pipe (`|`) connects the output of one command to the input of another.

The combination:

```bash
--dry-run=client -o yaml | kubectl apply -f -
```

allows the same command to create the Secret if it does not exist or update it if it already exists.

**Why must this happen before deployment?**

If Kubernetes tries to pull a private image using an expired token, the new pod can encounter `ImagePullBackOff`.

Refreshing the registry Secret first reduces that risk.

### Step 3 — Deploy New SHA-Tagged Images

In M5, Docker images were tagged using the Git commit SHA:

```text
<backend-ECR-repository>:<github.sha>
<frontend-ECR-repository>:<github.sha>
```

The commit SHA provides a unique image tag associated with the source-code revision.

The backend deployment is updated with:

```bash
kubectl set image deployment/backend \
  backend=<backend-ECR-repository>:<github.sha> \
  -n taskflow
```

There are two different uses of the word `backend`:

- `deployment/backend` identifies the Kubernetes Deployment.
- `backend=...` identifies the container inside that Deployment.

The frontend is updated similarly:

```bash
kubectl set image deployment/frontend \
  frontend=<frontend-ECR-repository>:<github.sha> \
  -n taskflow
```

GitHub Actions substitutes the actual repository URL and commit SHA when the workflow runs.

Kubernetes detects the changed image and starts a rolling update.

### Step 4 — Wait for Kubernetes Rollouts

Updating the image does not mean the application is already running successfully.

We therefore use:

```bash
kubectl rollout status deployment/backend \
  -n taskflow --timeout=300s

kubectl rollout status deployment/frontend \
  -n taskflow --timeout=300s
```

These commands wait for the deployments to finish rolling out.

The timeout is 300 seconds, or five minutes.

If a new pod cannot become Ready, the command eventually fails and the GitHub Actions job fails.

The `&&` operators in the deployment command ensure that later commands run only if the previous command succeeds.

This makes rollout verification an important deployment gate.

### Step 5 — External Health Check

Finally, the workflow tests the application from the GitHub Actions runner:

```bash
curl -sf "http://13.236.229.129/health"
```

The actual workflow uses the `EC2_HOST` secret rather than hardcoding the address.

The flags mean:

- `-s`: silent mode.
- `-f`: fail when the HTTP response indicates an HTTP error.

The health check retries up to 12 times, with a five-second sleep between failed attempts.

This gives the service up to approximately 60 seconds to become reachable.

If the endpoint responds successfully:

```text
Health check passed
```

The job exits with status `0`.

If all attempts fail, it exits with status `1`, causing the deployment job to fail.

## 6. Why the Order of Operations Matters

The deployment sequence is intentional:

```text
1. Establish SSH connection
          |
          v
2. Refresh ECR credentials
          |
          v
3. Update backend and frontend images
          |
          v
4. Wait for Kubernetes rollouts
          |
          v
5. Test the external health endpoint
```

Refreshing ECR credentials before changing the images is especially important because the previous registry token may have expired.

Waiting for rollouts prevents GitHub Actions from reporting success simply because the image-update commands were accepted.

The external health check then verifies that the application is reachable through the EC2 public IP.

## 7. Deployment Debugging and Successful Execution

During the first debugging attempt, the SSH private key was not formatted correctly in GitHub Secrets.

The missing beginning and ending markers were corrected, and the key formatting was normalized.

After that, the deployment completed successfully.

### GitHub Actions run

The successful deployment run was:

[View M6 deployment run](https://github.com/Aagaman-kc/Cloud-Based-Application-Deployment-on-AWS/actions/runs/48964063493/job/150601897250#logs)

The deploy job completed successfully in approximately 27 seconds.

### ECR Secret refresh result

The logs showed:

```text
secret/ecr-registry configured
```

Kubernetes also displayed a warning:

```text
Warning: resource secrets/ecr-registry is missing
the kubectl.kubernetes.io/last-applied-configuration
annotation which is required by kubectl apply.
```

This warning appeared because the existing Secret had previously been created without the annotation normally maintained by `kubectl apply`.

Kubernetes automatically patched the annotation.

The important result was:

```text
secret/ecr-registry configured
```

The warning did not prevent the Secret from being updated.

### Backend and frontend deployment results

The logs showed:

```text
deployment.apps/backend image updated
deployment.apps/frontend image updated
```

Kubernetes then waited for the new pods to become ready.

Backend:

```text
Waiting for deployment "backend" rollout to finish:
1 old replicas are pending termination...

deployment "backend" successfully rolled out
```

Frontend:

```text
deployment "frontend" successfully rolled out
```

Both deployments successfully completed their rollouts.

### External health-check result

The health-check step initially showed:

```text
Attempt 1 failed, retrying in 5s...
```

The next attempt succeeded:

```text
Health check passed
```

The first failed attempt was not a deployment failure. The retry mechanism allowed the service time to become reachable after the rollout.

### Final result

| Component | Result |
|---|---|
| SSH setup | Successful |
| ECR pull-secret refresh | Successful |
| Backend image update | Successful |
| Frontend image update | Successful |
| Backend rollout | Successful |
| Frontend rollout | Successful |
| External health check | Successful |
| GitHub Actions deploy job | Successful |

**M6 was successfully completed.**

## 8. What We Have Achieved

Before M6, our pipeline could test code, build Docker images, scan them, and push them to ECR.

After M6, it can also deploy those images automatically to our running Kubernetes cluster.

The complete process is now:

```text
Developer pushes code to main
              |
              v
       GitHub Actions
              |
              v
       Run backend tests
              |
              v
       Build Docker images
              |
              v
       Scan images with Trivy
              |
              v
       Push images to ECR
              |
              v
       Connect to EC2 using SSH
              |
              v
       Refresh ECR credentials
              |
              v
       Update Kubernetes Deployments
              |
              v
       Wait for rollout completion
              |
              v
       Test application health
              |
              v
       Deployment successful
```

This is a practical implementation of a CI/CD pipeline using GitHub Actions, Docker, Amazon ECR, EC2, and Kubernetes (k3s).

## 9. Important Security and Production Considerations

The current implementation works for our project, but there are improvements worth making before treating it as a production-grade deployment system:

1. **Rotate exposed credentials:** If an SSH private key or AWS access key has been exposed, replace it and update the corresponding GitHub Secret.
2. **Protect SSH host verification:** Pin a verified EC2 host-key fingerprint instead of trusting the first key returned by `ssh-keyscan`.
3. **Use AWS OIDC:** Consider replacing long-lived AWS IAM access keys in GitHub Secrets with GitHub Actions OIDC and an appropriately restricted IAM role.
4. **Restrict deployment permissions:** The deployment identity should have only the permissions it needs.
5. **Protect Kubernetes credentials:** Keep registry tokens and Kubernetes Secrets out of workflow logs and source control.
6. **Use immutable image tags:** Continue using commit SHAs rather than relying on mutable tags such as `latest`.
7. **Consider rollback:** A production deployment should have a documented recovery process if the new application version fails.

## 10. Next Milestone

With M6 complete, the project now has automated CI and CD.

The next milestone can focus on improving the production readiness of the infrastructure, including monitoring, autoscaling, security, ingress, and operational reliability.

