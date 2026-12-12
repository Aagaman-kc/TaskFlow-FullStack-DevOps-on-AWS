# TaskFlow — AWS, k3s & Kubernetes Deployment

> A beginner-friendly guide to deploying the TaskFlow full-stack application on AWS EC2 using Docker, Amazon ECR, and k3s Kubernetes.

---

## 1. Project Overview

TaskFlow is a full-stack application with three main components:

| Component | Technology | Responsibility |
|---|---|---|
| Frontend | React, Vite, Nginx | User interface |
| Backend | FastAPI, Python | API and application logic |
| Database | PostgreSQL | Persistent task storage |

The application is deployed on an AWS EC2 instance. Instead of running each container manually, we use Kubernetes through **k3s** to manage the application.

### What we are building

```text
                       INTERNET
                           |
                           |
                    AWS Elastic IP
                    13.236.229.129
                           |
                           |
                    AWS EC2 Instance
                       Ubuntu 22.04
                           |
                           |
                      k3s Cluster
                           |
             +-------------+-------------+
             |             |             |
             |             |             |
          Frontend       Backend      PostgreSQL
          Deployment    Deployment    StatefulSet
             |             |             |
           Nginx         FastAPI       PostgreSQL
             |             |             |
             +------ backend:8000       PVC
                           |
                     Database access
```

The user opens the application through the EC2 public IP.

Nginx serves the React frontend and forwards API requests to the FastAPI backend. The backend communicates with PostgreSQL.

---

## 2. Understanding the Technologies

Before looking at the configuration, understand the purpose of each technology.

### 2.1 Docker

Docker packages an application and its dependencies into an image.

For example:

- The frontend image contains the React build and Nginx.
- The backend image contains FastAPI and its Python dependencies.
- PostgreSQL uses an official PostgreSQL image.

An image is a packaged template. A container is a running instance of that image.

### 2.2 Amazon ECR

**Amazon Elastic Container Registry (ECR)** is AWS's private Docker image registry.

We build our Docker images locally and push them to ECR.

```text
Local Machine
     |
     | docker build
     v
Docker Images
     |
     | docker push
     v
Amazon ECR
     |
     | Kubernetes pulls images
     v
EC2 / k3s
     |
     v
Running Containers
```

Why do we need ECR?

Our EC2 instance needs to download the application images. ECR stores those images in a private repository that AWS infrastructure can access.

We created two repositories:

- `taskflow-backend`
- `taskflow-frontend`

### 2.3 Kubernetes

Kubernetes manages containers.

Instead of manually starting containers, we describe the desired application state using YAML files.

For example:

- A Deployment describes how to run the backend.
- A Service provides a stable network address for the backend.
- A StatefulSet manages PostgreSQL.
- A PersistentVolumeClaim requests persistent storage.

Kubernetes continuously tries to maintain the state described in these files.

### 2.4 k3s

k3s is a lightweight Kubernetes distribution.

It provides the Kubernetes functionality we need without requiring a large managed Kubernetes cluster.

We use k3s because:

- We are deploying on one EC2 instance.
- We have limited memory and CPU resources.
- We want to learn real Kubernetes concepts.
- We do not need the additional cost and complexity of Amazon EKS for this learning deployment.

**Important:** k3s is still Kubernetes. We use normal Kubernetes concepts such as Pods, Deployments, Services, StatefulSets, Secrets, and PVCs.

---

## 3. AWS Infrastructure

Our infrastructure is provisioned using Terraform.

### 3.1 AWS resources

The Terraform configuration creates the following resources:

| Resource | Purpose |
|---|---|
| ECR backend repository | Stores backend Docker images |
| ECR frontend repository | Stores frontend Docker images |
| IAM CI user | Allows CI to access required AWS services |
| IAM policy | Defines CI permissions |
| IAM access key | Allows programmatic AWS authentication |
| EC2 IAM role | Gives EC2 AWS permissions |
| IAM instance profile | Attaches the role to EC2 |
| EC2 key pair | Allows SSH authentication |
| Security Group | Controls inbound network traffic |
| EC2 instance | Runs Ubuntu and k3s |
| Elastic IP | Provides a stable public IP |

The EC2 instance uses:

- Ubuntu 22.04
- Instance type: `t3.small`
- Root storage: 20 GB gp3
- AWS region: `ap-southeast-2` (Sydney)

### 3.2 Why does EC2 need an IAM role?

Our EC2 instance needs permission to authenticate with ECR and download private Docker images.

We attach an IAM role to the instance through an instance profile.

The role has the AWS-managed policy:

`AmazonEC2ContainerRegistryReadOnly`

This allows the EC2 instance to obtain ECR authorization and read images.

It is better than putting permanent AWS access keys directly inside the EC2 machine.

### 3.3 Security Group

The Security Group currently allows:

| Port | Protocol | Purpose |
|---|---|---|
| 22 | TCP | SSH access |
| 80 | TCP | Access to the frontend |

SSH is currently open to `0.0.0.0/0`, meaning any internet address can attempt to connect. Actual authentication still requires the private SSH key.

This is a learning-environment trade-off. For production, restrict SSH access or use AWS Systems Manager Session Manager.

### 3.4 Current EC2 connection

```powershell
ssh -i ~/.ssh/taskflow-key ubuntu@13.236.229.129
```

Explanation:

- `ssh` starts a secure remote connection.
- `-i` specifies the private SSH key.
- `ubuntu` is the Linux username.
- `13.236.229.129` is the EC2 public IP.

Once connected, commands run on the remote Ubuntu machine rather than your Windows laptop.

---

## 4. Installing k3s on EC2

We installed k3s directly through SSH. No separate installation script was needed.

### 4.1 Installation command

```bash
curl -sfL https://get.k3s.io | INSTALL_K3S_EXEC="--disable traefik --write-kubeconfig-mode 644" sh -
```

### Understanding the command

| Part | Meaning |
|---|---|
| `curl` | Downloads content from a URL |
| `-s` | Runs silently |
| `-f` | Fails on an HTTP error |
| `-L` | Follows redirects |
| `https://get.k3s.io` | Official k3s installation script |
| `|` | Sends downloaded content to the next command |
| `sh -` | Executes the installation script |

The `INSTALL_K3S_EXEC` variable passes configuration options to k3s.

**Why `--disable traefik`?**

k3s normally installs Traefik as its default Ingress controller. We do not need it for this deployment because we use the frontend Nginx container and k3s ServiceLB.

Disabling Traefik also avoids running an additional component on our small EC2 instance.

**Why `--write-kubeconfig-mode 644`?**

k3s creates a kubeconfig file at:

```text
/etc/rancher/k3s/k3s.yaml
```

The kubeconfig contains the information required by `kubectl` to communicate with the Kubernetes API server.

Mode `644` allows the file to be read by non-root users. We still copy it into the Ubuntu user's private `.kube` directory and restrict that copy's permissions.

### 4.2 Configure kubectl for Ubuntu

Run these commands after installation:

```bash
mkdir -p ~/.kube

sudo cp /etc/rancher/k3s/k3s.yaml ~/.kube/config

sudo chown ubuntu:ubuntu ~/.kube/config

chmod 600 ~/.kube/config

echo 'export KUBECONFIG=$HOME/.kube/config' >> ~/.bashrc

source ~/.bashrc
```

What each command does:

1. `mkdir -p ~/.kube` creates the directory used by kubectl.
2. `cp` copies the k3s kubeconfig into the Ubuntu user's home directory.
3. `chown` makes the Ubuntu user the owner of the copied file.
4. `chmod 600` allows only the owner to read and write it.
5. `echo` adds the KUBECONFIG environment variable to `.bashrc`.
6. `source ~/.bashrc` loads the updated shell configuration immediately.

Now we can run:

```bash
kubectl get nodes
```

instead of:

```bash
sudo k3s kubectl get nodes
```

### 4.3 Verify k3s

```bash
systemctl is-active k3s

kubectl get nodes -o wide

kubectl get storageclass

kubectl get pods -A
```

Our verified output showed:

- One Kubernetes node.
- Node status: `Ready`.
- Kubernetes version: `v1.37.3+k3s1`.
- `local-path` StorageClass available.
- CoreDNS running.
- Local-path provisioner running.
- Metrics Server running.
- No Traefik pods.

This confirms that the single-node k3s cluster is operational.

---

## 5. Understanding the Kubernetes Folder Structure

Our Kubernetes configuration is organized like this:

```text
k8s/
│
├── namespace.yaml
│
├── postgres/
│   ├── secret.yaml.example
│   ├── service.yaml
│   └── statefulset.yaml
│
├── backend/
│   ├── deployment.yaml
│   └── service.yaml
│
└── frontend/
    ├── deployment.yaml
    └── service.yaml
```

Each YAML file describes a Kubernetes resource.

We separate the files by application component to make the project easier to understand and maintain.

---

## 6. Namespace

File: `k8s/namespace.yaml`

```yaml
apiVersion: v1
kind: Namespace

metadata:
  name: taskflow
```

### What is a Namespace?

A Namespace logically separates Kubernetes resources.

For example, Kubernetes already has system resources inside namespaces such as `kube-system`.

We create our own namespace called `taskflow` so that all application resources stay together.

Instead of mixing our application with Kubernetes system resources, we can manage it separately.

### Explanation

- `apiVersion: v1` specifies the Kubernetes API version.
- `kind: Namespace` tells Kubernetes what resource to create.
- `metadata.name` gives the namespace its name.

Apply it:

```bash
kubectl apply -f namespace.yaml
```

---

## 7. PostgreSQL Deployment

PostgreSQL is our application's database.

We use a StatefulSet rather than a normal Deployment because databases need stable identity and persistent storage.

### 7.1 Database credentials

File: `k8s/postgres/secret.yaml.example`

```yaml
apiVersion: v1
kind: Secret

metadata:
  name: db-credentials
  namespace: taskflow

type: Opaque

stringData:
  POSTGRES_USER: postgres
  POSTGRES_PASSWORD: CHANGE_ME
  POSTGRES_DB: taskdb
  DATABASE_URL: postgresql://postgres:CHANGE_ME@postgres:5432/taskdb
```

### What is a Kubernetes Secret?

A Secret stores sensitive configuration such as:

- Database username
- Database password
- Database connection URL

Instead of writing the database password directly inside the PostgreSQL and backend configuration files, we reference the Secret.

This keeps the configuration files reusable without exposing the actual password.

**Why do we have only `secret.yaml.example`?**

The `.example` file is a template. It is safe to keep in the repository because it contains a placeholder rather than the real password.

We do not need to create a permanent `secret.yaml` file.

On EC2, we generate the actual Secret temporarily:

```bash
cp postgres/secret.yaml.example /tmp/secret.yaml

PW=$(openssl rand -hex 16)

sed -i "s/CHANGE_ME/${PW}/g" /tmp/secret.yaml

kubectl apply -f /tmp/secret.yaml

rm /tmp/secret.yaml
```

Explanation:

1. Copy the example file into `/tmp`.
2. Generate a random hexadecimal password.
3. Replace every `CHANGE_ME` placeholder with that password.
4. Apply the generated file to Kubernetes.
5. Delete the temporary file.

The same generated password is used in both `POSTGRES_PASSWORD` and `DATABASE_URL`. This ensures that the backend and database use matching credentials.

The Secret object remains in Kubernetes after the temporary file is deleted.

**Important:** Kubernetes Secrets are not automatically encrypted just because they are called Secrets. Protect access to the cluster and its underlying state.

### 7.2 PostgreSQL Service

File: `k8s/postgres/service.yaml`

```yaml
apiVersion: v1
kind: Service

metadata:
  name: postgres
  namespace: taskflow

spec:
  clusterIP: None

  selector:
    app: postgres

  ports:
    - port: 5432
      targetPort: 5432
```

### What is a Service?

A Pod can be replaced, restarted, or recreated. Its IP address can change.

A Kubernetes Service provides a stable network identity for accessing Pods.

Here, the Service is named `postgres`.

The backend can connect to the database using:

```text
postgres:5432
```

### Why `clusterIP: None`?

This creates a **headless Service**.

It does not allocate a normal virtual ClusterIP. It provides DNS discovery for the StatefulSet's Pods and their stable network identities.

This is useful for StatefulSets.

Port `5432` is PostgreSQL's default port.

### 7.3 PostgreSQL StatefulSet

File: `k8s/postgres/statefulset.yaml`

```yaml
apiVersion: apps/v1
kind: StatefulSet

metadata:
  name: postgres
  namespace: taskflow

spec:
  serviceName: postgres
  replicas: 1

  selector:
    matchLabels:
      app: postgres

  template:
    metadata:
      labels:
        app: postgres

    spec:
      containers:
        - name: postgres
          image: postgres:16-alpine

          ports:
            - containerPort: 5432

          env:
            - name: POSTGRES_USER
              valueFrom:
                secretKeyRef:
                  name: db-credentials
                  key: POSTGRES_USER

            - name: POSTGRES_PASSWORD
              valueFrom:
                secretKeyRef:
                  name: db-credentials
                  key: POSTGRES_PASSWORD

            - name: POSTGRES_DB
              valueFrom:
                secretKeyRef:
                  name: db-credentials
                  key: POSTGRES_DB

          volumeMounts:
            - name: data
              mountPath: /var/lib/postgresql/data

          readinessProbe:
            exec:
              command: ["pg_isready", "-U", "postgres"]
            initialDelaySeconds: 5
            periodSeconds: 5

          resources:
            requests:
              memory: "128Mi"
              cpu: "100m"

            limits:
              memory: "384Mi"
              cpu: "500m"

  volumeClaimTemplates:
    - metadata:
        name: data

      spec:
        accessModes: ["ReadWriteOnce"]

        storageClassName: local-path

        resources:
          requests:
            storage: 5Gi
```

### Understanding the important parts

**StatefulSet**

A StatefulSet manages applications that need stable identity and storage.

PostgreSQL is stateful because it stores data that must survive container restarts.

**replicas: 1**

We run one PostgreSQL Pod.

We are using a single small EC2 instance, so one database instance is appropriate for this learning deployment.

**image: postgres:16-alpine**

This tells Kubernetes to use the PostgreSQL 16 Alpine image.

Alpine is a lightweight Linux distribution, helping keep the image relatively small.

**env and secretKeyRef**

These lines load database credentials from our Kubernetes Secret.

For example:

```yaml
- name: POSTGRES_PASSWORD
  valueFrom:
    secretKeyRef:
      name: db-credentials
      key: POSTGRES_PASSWORD
```

This means:

- Find the Secret named `db-credentials`.
- Read its `POSTGRES_PASSWORD` key.
- Set that value as the container's environment variable.

**volumeMounts**

```yaml
volumeMounts:
  - name: data
    mountPath: /var/lib/postgresql/data
```

This tells PostgreSQL where to store its database files.

Without persistent storage, database data could disappear when the container is recreated.

**volumeClaimTemplates**

```yaml
volumeClaimTemplates:
  - metadata:
      name: data
```

This automatically creates a PersistentVolumeClaim for the StatefulSet.

The claim requests:

```yaml
storageClassName: local-path
resources:
  requests:
    storage: 5Gi
```

Our k3s cluster already has a StorageClass named `local-path`.

The local-path provisioner creates storage backed by the EC2 instance's local disk.

**Important limitation:** this is local storage, not highly available network storage. If the EC2 instance and its disk are lost, the database data can be lost too.

**readinessProbe**

```yaml
readinessProbe:
  exec:
    command: ["pg_isready", "-U", "postgres"]
```

Kubernetes periodically checks whether PostgreSQL is ready to accept connections.

It helps Kubernetes distinguish a running container from a database that is actually ready.

**resources**

```yaml
requests:
  memory: "128Mi"
  cpu: "100m"

limits:
  memory: "384Mi"
  cpu: "500m"
```

Requests describe the resources Kubernetes should reserve when scheduling the Pod.

Limits define the maximum CPU and memory the container can use.

We use resource limits because the EC2 instance has only about 1.9 GiB of total RAM.

---

## 8. Backend Deployment

File: `k8s/backend/deployment.yaml`

```yaml
apiVersion: apps/v1
kind: Deployment

metadata:
  name: backend
  namespace: taskflow

spec:
  replicas: 1

  selector:
    matchLabels:
      app: backend

  template:
    metadata:
      labels:
        app: backend

    spec:
      imagePullSecrets:
        - name: ecr-registry

      containers:
        - name: backend
          image: 713168641684.dkr.ecr.ap-southeast-2.amazonaws.com/taskflow-backend:bootstrap

          ports:
            - containerPort: 8000

          env:
            - name: DATABASE_URL
              valueFrom:
                secretKeyRef:
                  name: db-credentials
                  key: DATABASE_URL

          readinessProbe:
            httpGet:
              path: /health
              port: 8000
            initialDelaySeconds: 5
            periodSeconds: 5

          livenessProbe:
            httpGet:
              path: /health
              port: 8000
            initialDelaySeconds: 15
            periodSeconds: 10

          resources:
            requests:
              memory: "64Mi"
              cpu: "50m"

            limits:
              memory: "256Mi"
              cpu: "500m"
```

### What is a Deployment?

A Deployment manages stateless application Pods.

It makes sure the desired number of Pods are running.

For example:

```yaml
replicas: 1
```

means Kubernetes should maintain one backend Pod.

If the Pod crashes, Kubernetes attempts to create another one.

### Understanding the image

```yaml
image: 713168641684.dkr.ecr.ap-southeast-2.amazonaws.com/taskflow-backend:bootstrap
```

This is the backend Docker image stored in ECR.

The image has three important parts:

- AWS account registry address.
- Repository name: `taskflow-backend`.
- Image tag: `bootstrap`.

### What is imagePullSecrets?

```yaml
imagePullSecrets:
  - name: ecr-registry
```

Our ECR repositories are private.

Kubernetes needs authentication to download the images.

The Secret named `ecr-registry` provides the ECR authentication information required to pull the image.

### Database connection

```yaml
env:
  - name: DATABASE_URL
    valueFrom:
      secretKeyRef:
        name: db-credentials
        key: DATABASE_URL
```

This injects the database connection URL into the backend container.

The URL follows this structure:

```text
postgresql://USERNAME:PASSWORD@HOST:PORT/DATABASE
```

For our application:

- Username: `postgres`
- Password: generated during deployment
- Host: `postgres`
- Port: `5432`
- Database: `taskdb`

The hostname `postgres` works because Kubernetes provides DNS discovery for Services inside the cluster.

### Health checks

**Readiness probe**

Checks whether the backend is ready to receive traffic.

**Liveness probe**

Checks whether the backend is still healthy. If it becomes unhealthy, Kubernetes can restart the container.

Both probes use:

```text
/health
```

This assumes the FastAPI application exposes a working health endpoint.

---

## 9. Backend Service

File: `k8s/backend/service.yaml`

```yaml
apiVersion: v1
kind: Service

metadata:
  name: backend
  namespace: taskflow

spec:
  selector:
    app: backend

  ports:
    - port: 8000
      targetPort: 8000
```

The backend Service gives the backend Pod a stable internal address.

The frontend Nginx container can communicate with it using:

```text
http://backend:8000
```

Notice that we do not expose the backend directly to the public internet.

It is an internal ClusterIP Service by default.

The frontend is the public entry point.

---

## 10. Frontend Deployment

File: `k8s/frontend/deployment.yaml`

```yaml
apiVersion: apps/v1
kind: Deployment

metadata:
  name: frontend
  namespace: taskflow

spec:
  replicas: 1

  selector:
    matchLabels:
      app: frontend

  template:
    metadata:
      labels:
        app: frontend

    spec:
      imagePullSecrets:
        - name: ecr-registry

      containers:
        - name: frontend
          image: 713168641684.dkr.ecr.ap-southeast-2.amazonaws.com/taskflow-frontend:bootstrap

          ports:
            - containerPort: 80

          resources:
            requests:
              memory: "32Mi"
              cpu: "50m"

            limits:
              memory: "128Mi"
              cpu: "250m"
```

This Deployment runs our frontend image.

The frontend container uses Nginx to:

1. Serve the React application's static files.
2. Forward API requests to the backend Service.

We use one replica initially because our EC2 instance has limited memory.

---

## 11. Frontend Service

File: `k8s/frontend/service.yaml`

```yaml
apiVersion: v1
kind: Service

metadata:
  name: frontend
  namespace: taskflow

spec:
  type: LoadBalancer

  selector:
    app: frontend

  ports:
    - port: 80
      targetPort: 80
```

### Why is the frontend Service different?

The backend Service is internal.

The frontend Service uses:

```yaml
type: LoadBalancer
```

This asks Kubernetes to expose the frontend externally.

k3s includes a lightweight ServiceLB implementation. It handles LoadBalancer Services without requiring an AWS Application Load Balancer.

Our frontend listens on port 80.

The user can access the application through the EC2 public IP:

```text
http://13.236.229.129/
```

The Service's reported `EXTERNAL-IP` can show the EC2 private node address, `172.31.12.9`. That is expected in this setup: AWS maps the Elastic IP to the instance's private network address.

---

## 12. Fixing Nginx for Kubernetes

This is one of the most important changes in the deployment.

File: `frontend/nginx.conf`

Our original Nginx configuration used:

```nginx
proxy_pass http://app:8000;
```

The hostname `app` was the Docker Compose service name.

However, our Kubernetes backend Service is named `backend`.

Therefore, Kubernetes cannot resolve `app` as the backend Service.

If we leave the old configuration, API requests can fail with `502 Bad Gateway`.

### Updated Nginx configuration

```nginx
server {
    listen 80;

    location / {
        root /usr/share/nginx/html;
        index index.html;
        try_files $uri $uri/ /index.html;
    }

    location /tasks {
        proxy_pass http://backend:8000/tasks;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }

    location /health {
        proxy_pass http://backend:8000/health;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }

    location /docs {
        proxy_pass http://backend:8000/docs;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }

    location /openapi.json {
        proxy_pass http://backend:8000/openapi.json;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

### Understanding the configuration

**Frontend route**

```nginx
location / {
    root /usr/share/nginx/html;
    index index.html;
    try_files $uri $uri/ /index.html;
}
```

This serves the React frontend.

`try_files` falls back to `index.html`, which is important for React client-side routing.

**API proxy**

```nginx
location /tasks {
    proxy_pass http://backend:8000/tasks;
}
```

When a browser requests `/tasks`, Nginx forwards the request to the backend Service.

The hostname `backend` is resolved through Kubernetes DNS.

**Forwarding headers**

```nginx
proxy_set_header Host $host;
proxy_set_header X-Real-IP $remote_addr;
```

These headers forward the original request host and client IP information to the backend.

### Why rebuild the frontend image?

The Nginx configuration is copied into the frontend Docker image during the image build.

Changing the local `nginx.conf` does not automatically change an image that was already built.

Therefore, after editing the file, we must rebuild and push the frontend image again.

---

## 13. Updating Docker Compose

Our local Docker Compose setup originally used the service name `app`.

We rename that service to `backend` so that the Nginx hostname is consistent in both environments.

The important change is:

```yaml
services:
  backend:
    # Keep the existing backend build,
    # environment, healthcheck and database settings.

  frontend:
    # Keep the existing frontend configuration.
    depends_on:
      backend:
        condition: service_healthy
```

In the existing Compose file:

- Rename `app:` to `backend:`.
- Update any `depends_on` reference from `app` to `backend`.
- Keep the existing database configuration.
- Keep the existing build settings and health check.

Why?

Docker Compose automatically provides DNS names based on service names.

When the service is called `backend`, the frontend can resolve:

```text
backend:8000
```

This gives us a consistent backend hostname across local development and Kubernetes.

### Verify locally

Run from the project root:

```powershell
docker compose down

docker compose up -d --build
```

Open:

```text
http://localhost:8080/
```

Check that the UI loads and task operations work before building the deployment images.

---

## 14. Building and Pushing Images to ECR

We need to publish both application images before Kubernetes can deploy them.

Run these commands from the project root in PowerShell.

### 14.1 Authenticate Docker with ECR

```powershell
$account = (aws sts get-caller-identity --query Account --output text)

aws ecr get-login-password --region ap-southeast-2 |
docker login --username AWS --password-stdin "$account.dkr.ecr.ap-southeast-2.amazonaws.com"
```

Explanation:

- `aws sts get-caller-identity` identifies the currently authenticated AWS account.
- `aws ecr get-login-password` obtains an ECR authentication token.
- `docker login` authenticates Docker with the private registry.

### 14.2 Build and push the backend

```powershell
$ecrBackend = (terraform -chdir=infra/terraform output -raw ecr_backend_url)

docker build -t "${ecrBackend}:bootstrap" ./backend

docker push "${ecrBackend}:bootstrap"
```

Explanation:

1. Read the backend ECR URL from Terraform outputs.
2. Build the backend Docker image.
3. Tag it as `bootstrap`.
4. Push it to the private ECR repository.

### 14.3 Build and push the frontend

```powershell
$ecrFrontend = (terraform -chdir=infra/terraform output -raw ecr_frontend_url)

docker build -t "${ecrFrontend}:bootstrap" ./frontend

docker push "${ecrFrontend}:bootstrap"
```

The frontend is rebuilt after changing `nginx.conf`, so the new image contains the corrected backend hostname.

### 14.4 Verify ECR images

```powershell
aws ecr list-images --region ap-southeast-2 --repository-name taskflow-backend --query "imageIds[].imageTag" --output text

aws ecr list-images --region ap-southeast-2 --repository-name taskflow-frontend --query "imageIds[].imageTag" --output text
```

Both repositories should contain the `bootstrap` tag.

---

## 15. Deploying to Kubernetes

After building the images and creating the Kubernetes YAML files, we copy the `k8s` directory to EC2.

### 15.1 Copy the manifests

Run this on the Windows laptop from the repository root:

```powershell
scp -i ~/.ssh/taskflow-key -r k8s ubuntu@13.236.229.129:/home/ubuntu/
```

This transfers the entire `k8s` directory to EC2.

### 15.2 Connect to EC2

```powershell
ssh -i ~/.ssh/taskflow-key ubuntu@13.236.229.129
```

Now we are inside the EC2 machine.

Move into the Kubernetes directory:

```bash
cd ~/k8s
```

### 15.3 Apply the Namespace

```bash
kubectl apply -f namespace.yaml
```

This creates the `taskflow` namespace.

All our application resources will be created inside it.

### 15.4 Create the database Secret

```bash
cp postgres/secret.yaml.example /tmp/secret.yaml

PW=$(openssl rand -hex 16)

sed -i "s/CHANGE_ME/${PW}/g" /tmp/secret.yaml

kubectl apply -f /tmp/secret.yaml

rm /tmp/secret.yaml
```

This creates the actual Kubernetes Secret without committing the real database password to Git.

### 15.5 Deploy PostgreSQL

```bash
kubectl apply -f postgres/
```

This applies:

- PostgreSQL headless Service.
- PostgreSQL StatefulSet.

Wait for PostgreSQL to become ready:

```bash
kubectl wait --for=condition=ready pod -l app=postgres -n taskflow --timeout=120s
```

Why wait?

The backend needs the database to be available.

Waiting prevents us from moving forward before PostgreSQL is ready.

### 15.6 Create the ECR image pull Secret

```bash
TOKEN=$(aws ecr get-login-password --region ap-southeast-2)

kubectl create secret docker-registry ecr-registry \
  --docker-server=713168641684.dkr.ecr.ap-southeast-2.amazonaws.com \
  --docker-username=AWS \
  --docker-password=$TOKEN \
  -n taskflow
```

### Why do we need this Secret?

The EC2 instance has an IAM role that can read ECR images.

However, Kubernetes Pods do not automatically inherit the EC2 instance profile's credentials as image-pull credentials.

We create `ecr-registry` so the kubelet can authenticate to ECR when pulling our private images.

**Important:** ECR authorization tokens are temporary and normally valid for 12 hours. If a future deployment fails with `ImagePullBackOff`, the token may have expired. Refresh the Secret with a new ECR token.

### 15.7 Deploy the backend

```bash
kubectl apply -f backend/
```

This creates:

- Backend Deployment.
- Backend ClusterIP Service.

The backend runs inside the cluster and connects to PostgreSQL through `postgres:5432`.

### 15.8 Deploy the frontend

```bash
kubectl apply -f frontend/
```

This creates:

- Frontend Deployment.
- Frontend LoadBalancer Service.

The frontend becomes the public entry point for the application.

---

## 16. How the Application Communicates

This is the most important architecture concept to understand.

```text
                  USER'S BROWSER
                         |
                         |
                  http://EC2-IP/
                         |
                         v
                FRONTEND SERVICE
                   Port 80
                         |
                         v
                FRONTEND POD (Nginx)
                         |
             +-----------+-----------+
             |                       |
             |                       |
        React files             API request
                                     |
                                     v
                              backend:8000
                                     |
                                     v
                              BACKEND SERVICE
                                     |
                                     v
                               BACKEND POD
                                  FastAPI
                                     |
                                     |
                            DATABASE_URL
                                     |
                                     v
                               postgres:5432
                                     |
                                     v
                              POSTGRES SERVICE
                                     |
                                     v
                              POSTGRES POD
                                     |
                                     v
                              PERSISTENT VOLUME
```

### Example: user creates a task

1. The user opens the React application.
2. Nginx serves the frontend files.
3. The user creates a task.
4. The browser sends an API request to `/tasks`.
5. Nginx forwards the request to `backend:8000`.
6. Kubernetes DNS resolves `backend` to the backend Service.
7. The backend receives the request.
8. FastAPI uses `DATABASE_URL` to connect to PostgreSQL.
9. PostgreSQL stores the task in its persistent volume.
10. The backend returns the response to the frontend.

The frontend does not need to know the backend Pod's IP address.

It only needs the stable Kubernetes Service name:

```text
backend
```

Likewise, the backend does not need to know the PostgreSQL Pod's IP address.

It uses:

```text
postgres
```

This is one of the main benefits of Kubernetes Services and cluster DNS.

---

## 17. Understanding the Deployment Results

After applying the manifests, we ran:

```bash
kubectl get pods -n taskflow

kubectl get svc -n taskflow

kubectl get pvc -n taskflow
```

### 17.1 Pod status

Our captured output showed:

```text
NAME                       READY   STATUS
backend-7c97b4f596-m2g5z   0/1     ContainerCreating
frontend-5fb5bc557-zqvmx   1/1     Running
postgres-0                 1/1     Running
```

Interpretation:

| Pod | Observed status | Meaning |
|---|---|---|
| Backend | ContainerCreating | Kubernetes was still preparing the container |
| Frontend | Running | Frontend container was running |
| PostgreSQL | Running | Database container was running |

The backend had not yet reached `Running` in this particular snapshot. We must check it again before declaring the entire application healthy.

### 17.2 Service status

Our captured output showed:

```text
NAME       TYPE           CLUSTER-IP      EXTERNAL-IP   PORT(S)
backend    ClusterIP      10.43.54.238    <none>        8000/TCP
frontend   LoadBalancer   10.43.161.171   172.31.12.9    80:32596/TCP
postgres   ClusterIP      None            <none>        5432/TCP
```

Interpretation:

**Backend**

- Type: ClusterIP.
- Internal only.
- Listens on port 8000.

**Frontend**

- Type: LoadBalancer.
- Exposed through k3s ServiceLB.
- Uses port 80.
- The reported external IP is the EC2 private address `172.31.12.9`.

**PostgreSQL**

- Headless Service.
- No public exposure.
- Port 5432.

The EC2 Elastic IP is `13.236.229.129`. AWS maps that public address to the instance's private network address.

### 17.3 PersistentVolumeClaim

Our captured output showed:

```text
NAME              STATUS   VOLUME
data-postgres-0   Bound    pvc-b299c730-0a0e-4c10-b368-291c0527f4e5
```

The PVC requested 5 GiB and reached `Bound`.

This means Kubernetes successfully associated the PostgreSQL storage claim with a PersistentVolume.

PostgreSQL now has persistent storage provisioned through the `local-path` StorageClass.

---

## 18. Useful Kubernetes Commands

These are the commands we will use regularly.

### Check Pods

```bash
kubectl get pods -n taskflow
```

Shows whether our application containers are running.

### Check Services

```bash
kubectl get svc -n taskflow
```

Shows the network endpoints used to access our application components.

### Check persistent storage

```bash
kubectl get pvc -n taskflow
```

Shows whether the database storage claim is bound.

### View Pod details

```bash
kubectl describe pod -n taskflow POD_NAME
```

Provides detailed information about a Pod, including events and errors.

### View application logs

```bash
kubectl logs -n taskflow POD_NAME
```

Displays the container's logs.

### View backend logs

```bash
kubectl logs -n taskflow -l app=backend
```

Useful when debugging FastAPI startup or database connection problems.

### Check deployment status

```bash
kubectl get deployments -n taskflow
```

Shows the desired and available replicas.

### Check resource usage

```bash
kubectl top pods -n taskflow
```

Displays resource usage when Metrics Server is available.

---

## 19. Troubleshooting Guide

| Problem | Possible reason | What to check |
|---|---|---|
| `ImagePullBackOff` | ECR token expired or pull Secret missing | Check `ecr-registry` and refresh its token |
| Backend `CrashLoopBackOff` | Application startup or database connection error | Check backend logs |
| Backend not ready | Health endpoint or application startup problem | Check `/health` and Pod events |
| Frontend returns 502 | Nginx points to the wrong backend hostname | Confirm `backend:8000` is inside the image |
| PVC remains Pending | StorageClass or volume provisioning problem | Check `kubectl describe pvc` |
| Frontend address remains Pending | ServiceLB has not completed setup | Check Service and system Pod status |

### Debugging examples

For a backend Pod:

```bash
kubectl describe pod -n taskflow -l app=backend

kubectl logs -n taskflow -l app=backend
```

For PostgreSQL:

```bash
kubectl logs -n taskflow postgres-0
```

For the frontend:

```bash
kubectl logs -n taskflow -l app=frontend
```

If Nginx still has the old configuration inside the image, rebuild and push the frontend image, then restart the Deployment:

```bash
kubectl rollout restart deployment/frontend -n taskflow
```

---

## 20. Current Project Status

### Completed and verified

- [x] Terraform AWS infrastructure provisioned.
- [x] EC2 instance created.
- [x] SSH access working.
- [x] AWS CLI installed on EC2.
- [x] GitHub repository variables and required secrets configured.
- [x] k3s installed.
- [x] Kubernetes node reached `Ready`.
- [x] `local-path` StorageClass available.
- [x] CoreDNS running.
- [x] Local-path provisioner running.
- [x] Metrics Server running.
- [x] Traefik disabled.
- [x] TaskFlow namespace created.
- [x] Database credentials Secret created.
- [x] PostgreSQL StatefulSet created.
- [x] PostgreSQL Pod reached `Running`.
- [x] PostgreSQL PVC reached `Bound`.
- [x] ECR image pull Secret created.
- [x] Backend and frontend Kubernetes resources created.
- [x] Frontend Pod reached `Running`.

### Still needs final verification

- [ ] Backend Pod reaches `1/1 Running`.
- [ ] Backend health endpoint responds successfully.
- [ ] Frontend can communicate with the backend.
- [ ] Application loads through the EC2 public IP.
- [ ] Swagger documentation is accessible.
- [ ] Creating a task works.
- [ ] Task data remains after a Pod restart.

**Important:** The last captured Pod output showed the backend in `ContainerCreating`. The deployment resources were created, but that output alone does not prove the complete application is healthy.

---

## 21. Next Steps

Once the application is verified end-to-end, the next milestones can be:

1. **CI/CD:** Build and push new images automatically through GitHub Actions.
2. **Continuous deployment:** Update Kubernetes Deployments automatically when new images are published.
3. **Scaling:** Experiment with backend replicas and Horizontal Pod Autoscaling where the available resources allow.
4. **Observability:** Add metrics, dashboards, and centralized logging.
5. **Security improvements:** Restrict SSH access, improve secret management, and review IAM permissions.
6. **Production architecture:** Evaluate managed Kubernetes, managed database storage, and more resilient infrastructure.

---

## 22. Final Mental Model

Remember these relationships:

| Concept | Simple meaning |
|---|---|
| Docker Image | Packaged application |
| Docker Container | Running application |
| ECR | Private storage for Docker images |
| EC2 | Virtual machine on AWS |
| k3s | Lightweight Kubernetes |
| Pod | Runs one or more containers |
| Deployment | Manages stateless application Pods |
| StatefulSet | Manages stateful applications such as PostgreSQL |
| Service | Stable network address for Pods |
| Namespace | Logical separation of resources |
| Secret | Stores sensitive configuration |
| PVC | Requests persistent storage |
| StorageClass | Defines how storage is provisioned |
| Nginx | Serves frontend files and forwards API requests |

The complete deployment flow is:

```text
WRITE APPLICATION CODE
         |
         v
BUILD DOCKER IMAGES
         |
         v
PUSH IMAGES TO ECR
         |
         v
KUBERNETES PULLS IMAGES
         |
         v
K3S CREATES AND MANAGES PODS
         |
         v
SERVICES CONNECT THE COMPONENTS
         |
         v
TASKFLOW APPLICATION RUNS ON AWS
```

The central idea is simple:

**Docker packages the application. ECR stores the images. Kubernetes runs and manages the containers. Services allow the components to communicate. Persistent storage protects the database files across container restarts.**