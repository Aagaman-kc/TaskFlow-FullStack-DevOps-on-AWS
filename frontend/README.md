# TaskFlow frontend

The frontend is a React single-page app built with Vite and served by Nginx in
the Docker Compose stack. Nginx also forwards API requests to the FastAPI
container, so the browser uses the same address for the website and API.

## Local development

```powershell
cd frontend
npm install
Copy-Item .env.example .env.local
npm run dev
```

For local development, set `VITE_API_URL` in `.env.local` to the URL where the
FastAPI service is reachable (for example, `http://localhost:8000`). The app
uses that value for the `/health` and `/tasks` endpoints. Vite reads this
setting when it starts or builds the app.

## Production build

```powershell
npm run build
```

Vite writes the static site to `dist/`. Host those files with a static web host
such as Amazon S3 and CloudFront, and set `VITE_API_URL` to the public API URL
before building. The API must allow browser requests from the frontend origin.

## Run with Docker Compose

From the repository root, build and start the frontend, API, and database:

```powershell
docker compose up --build -d
```

Open `http://localhost:8080`. The browser requests `/health` and `/tasks` from
that same address; Nginx inside the frontend container forwards those requests
to the API container. This is why the API does not need its own host port.
