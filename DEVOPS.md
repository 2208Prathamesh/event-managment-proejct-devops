# DevOps Final Project — CI/CD Pipeline for EventHub (Option 1)

**Problem statement:** Design and implement a complete CI/CD pipeline for a simple web application using industry-standard DevOps tools.

**Application:** EventHub – Node.js/Express + SQLite event registration web app.

## 1. Tools used

| Stage | Tool |
| :--- | :--- |
| Version control | Git, GitHub |
| CI/CD orchestration | GitHub Actions (`.github/workflows/ci-cd.yml`), Jenkins alternative (`Jenkinsfile`) |
| Code quality | ESLint |
| Testing | Jest + Supertest, coverage report |
| Security | `npm audit`, Trivy image scanning |
| Containerization | Docker (multi-stage), Docker Compose |
| Artifact registry | GitHub Container Registry (ghcr.io) |
| Deployment | SSH + `scripts/deploy.sh` with health-check gate |
| Monitoring | Prometheus (`/metrics`) + Grafana |

## 2. Pipeline

```mermaid
flowchart LR
  A[git push / PR] --> B[Lint]
  A --> C[Test + coverage]
  A --> D[npm audit]
  B & C & D --> E[Docker build]
  E --> F[Trivy scan]
  F --> G[Container smoke test<br/>/api/health + /metrics]
  G --> H[Push image to GHCR]
  H --> I[Deploy via SSH]
  I --> J[Health check]
  J --> K[Prometheus / Grafana monitoring]
```

- Pull requests run CI only (lint, test, audit, build, scan, smoke test).
- Pushes to `main` additionally publish `ghcr.io/<owner>/eventhub:sha-<commit>` and `:latest`, then deploy.
- Version tags (`v*`) publish a tagged image.
- Deploy fails (and prints logs) if `/api/health` is not healthy within 60s.

## 3. Setup

### Run locally with Docker
```bash
docker compose up -d --build                 # app on :3000
docker compose --profile monitoring up -d    # + Prometheus :9090, Grafana :3001 (admin/admin)
```
Useful endpoints: `/api/health`, `/metrics`.

### Run quality gates locally
```bash
npm ci
npm run lint
npm run test:coverage
npm audit --omit=dev --audit-level=high
```

### Enable automated deployment (optional)
In GitHub: Settings → Secrets and variables → Actions, add `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_SSH_KEY`. The target server needs Docker and a `~/eventhub` directory. Without these secrets the deploy job logs the published image and skips the remote step.

If the GHCR package is private, run `docker login ghcr.io` on the server (or make the package public).

## 4. Monitoring
Prometheus scrapes `eventhub:3000/metrics` every 15s. In Grafana (Prometheus data source is pre-provisioned) try:
- `rate(eventhub_http_request_duration_seconds_count[1m])` – request rate
- `histogram_quantile(0.95, sum(rate(eventhub_http_request_duration_seconds_bucket[5m])) by (le))` – p95 latency
- `eventhub_nodejs_heap_size_used_bytes` – memory

## 5. Suggested screenshots for the report
1. GitHub Actions run with all jobs green
2. Coverage artifact / Jest output
3. Trivy scan step log
4. Package published on GHCR
5. `docker ps` showing healthy container
6. Prometheus targets page (UP) and Grafana graph
