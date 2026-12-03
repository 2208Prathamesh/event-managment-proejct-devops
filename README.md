# EventHub — Event Registration System (DevOps Lab Project)

EventHub is a full-stack web-based Event Registration and Management System built with **Node.js**, **Express.js**, **SQLite**, and **Vanilla HTML5/CSS3/JavaScript**, paired with an automated **GitHub Actions CI/CD verification pipeline** and **Docker Compose** containerization with persistent SQLite volume storage.

> **DevOps final project:** full CI/CD pipeline (lint, test, security scan, Docker, GHCR publish, deploy, Prometheus/Grafana monitoring) is documented in [DEVOPS.md](DEVOPS.md).

---

## 1. Project Introduction

Educational institutions and engineering departments regularly host technical workshops, seminars, hackathons, and cultural sessions. Manual registration tracking via spreadsheets often causes duplicate bookings, over-subscription past room capacity, and fragmented attendance rosters.

**EventHub** solves this problem with a lightweight, self-hosted web application while demonstrating core **DevOps engineering principles**:
- Modular RESTful API architecture.
- Persistent relational storage with SQLite and foreign-key constraints.
- Automated unit and integration testing using **Jest** and **Supertest**.
- Reproducible container builds using **Docker** and **Docker Compose**.
- Continuous Integration (CI) verification and container health testing via **GitHub Actions**.

---

## 2. Objectives

1. **Full-Stack Application Development**: Build a responsive event portal supporting both participant registration and administrative event lifecycle management (Create, Read, Update, Delete).
2. **Data Integrity & Validation**: Enforce required field checks, email syntax validation, case-insensitive duplicate registration prevention (`UNIQUE(event_id, email)`), and real-time seat capacity enforcement.
3. **Automated Quality Assurance**: Validate every API endpoint and edge case through automated Jest & Supertest suites using an isolated in-memory SQLite database (`:memory:`).
4. **Containerization & Persistence**: Package the application in a lightweight `node:20-alpine` Docker image and persist SQLite records across container restarts using a named Docker volume (`eventhub_sqlite_data`).
5. **Automated CI Pipeline**: Trigger automated dependency installation (`npm ci`), test execution (`npm test`), Docker image builds, and live container `/api/health` smoke checks on every push or pull request to `main`.

---

## 3. Technology Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Runtime & Backend** | Node.js (v20+) & Express.js | HTTP server, REST API routing, request validation |
| **Database** | SQLite3 (`sqlite3`) | Embedded relational database with persistent file storage |
| **Frontend** | HTML5, CSS3, Vanilla JavaScript | Responsive single-page dashboard (`Command Precision` theme) |
| **Automated Testing** | Jest & Supertest | HTTP integration tests and database constraint verification |
| **Containerization** | Docker & Docker Compose | Container image packaging, port mapping, persistent volumes |
| **CI/CD Automation** | GitHub Actions (`ci-cd.yml`) | Automated build, test, and container smoke verification |
| **Version Control** | Git & GitHub | Source code management and branch workflow |

---

## 4. Architecture

```mermaid
flowchart LR
    subgraph Client["Browser Client (Port 3000)"]
        UI["HTML5 / CSS3 / Vanilla JS\n(Browse, Register, Admin Panel)"]
    end

    subgraph Container["Docker Container (eventhub-container)"]
        API["Express.js REST Server\n(server.js)"]
        RoutesE["Events Router\n(/api/events)"]
        RoutesR["Registrations Router\n(/api/registrations)"]
        DBLayer["SQLite Data Access Layer\n(database/db.js)"]
    end

    subgraph Storage["Docker Named Volume (eventhub_sqlite_data)"]
        SQLite[("eventhub.sqlite\nPersistent Database")]
    end

    UI <-->|"HTTP JSON Fetch"| API
    API --> RoutesE
    API --> RoutesR
    RoutesE --> DBLayer
    RoutesR --> DBLayer
    DBLayer <-->|"Read / Write SQL"| SQLite
```

---

## 5. Folder Structure

```text
event-registration-system/
├── .github/
│   └── workflows/
│       └── ci-cd.yml            # GitHub Actions CI & Docker verification workflow
├── database/
│   ├── data/                    # Persistent SQLite database directory (mounted in Docker)
│   ├── db.js                    # SQLite connection, schema initialization, and query helpers
│   └── seed.js                  # Optional, clearly labeled [DEMO] event seeder
├── public/
│   ├── css/
│   │   └── styles.css           # Responsive stylesheet (4px grid, WCAG AA contrast)
│   ├── js/
│   │   └── app.js               # Frontend state, API integration, and DOM rendering
│   └── index.html               # Main application interface
├── routes/
│   ├── events.js                # Event CRUD and optional demo seed endpoints
│   └── registrations.js         # Participant registration & validation endpoints
├── tests/
│   └── app.test.js              # 13 automated Jest + Supertest integration tests
├── .dockerignore                # Excludes node_modules, local DB files, and tests from image
├── .env.example                 # Environment variable template
├── .gitignore                   # Excludes node_modules, .env, and local SQLite files
├── Dockerfile                   # Production container definition (node:20-alpine)
├── docker-compose.yml           # Local container deployment & persistent volume definition
├── package.json                 # Dependencies and npm scripts
├── package-lock.json            # Deterministic dependency lockfile for npm ci
├── README.md                    # Complete project and DevOps documentation
└── server.js                    # Express app entrypoint and /api/health endpoint
```

---

## 6. Installation Instructions

### Prerequisites
- **Node.js** v20+ and **npm**
- **Git**
- **Docker Desktop** (for containerized execution)

### Clone and Install Dependencies
```bash
git clone https://github.com/<your-username>/event-registration-system.git
cd event-registration-system
npm install
```

### Environment Variables
Copy `.env.example` to `.env` if you wish to customize local settings:
```bash
cp .env.example .env
```

Default `.env.example` values:
```ini
PORT=3000
NODE_ENV=development
DB_PATH=./database/data/eventhub.sqlite
SEED_DEMO_DATA=false
```

> **Note on Demonstration Data**: By default, EventHub starts with a clean database (`SEED_DEMO_DATA=false`). You can load or remove clearly tagged `[DEMO]` events at any time directly from the **Admin panel** UI (`Load optional demo data` / `Remove demo data`) or by running `npm run seed`.

---

## 7. Local Execution Instructions (Node.js)

1. Start the application server:
   ```bash
   npm start
   ```
2. For development with automatic file watching:
   ```bash
   npm run dev
   ```
3. Open your browser and navigate to:
   ```text
   http://localhost:3000
   ```
4. Check the API health status endpoint:
   ```text
   http://localhost:3000/api/health
   ```

---

## 8. Docker Instructions (Local Deployment)

### Build and Run with Docker Compose (Recommended)
```bash
docker compose up -d --build
```
- The application is exposed at `http://localhost:3000`.
- SQLite data is stored inside the named Docker volume `eventhub_sqlite_data` mounted to `/usr/src/app/database/data`, ensuring all events and registrations persist across `docker compose down` and `docker compose up -d` restarts.

### Verify Running Container and Logs
```bash
docker compose ps
docker compose logs -f eventhub
```

### Stop Container (Preserving SQLite Volume Data)
```bash
docker compose down
```

### Optional: Relocating Docker Desktop Storage to External SSD (`F:\`)
If you wish to store Docker Desktop's WSL2 virtual disk on your external SSD (`F:\`) instead of `C:\`:
1. Open **Docker Desktop** -> **Settings** (gear icon) -> **Resources** -> **Advanced**.
2. Under **Disk image location**, click **Browse** and select a folder on your external SSD (for example, `F:\DockerData`).
3. Click **Apply & restart**.

---

## 9. CI/CD Pipeline Explanation

The GitHub Actions workflow defined in [`.github/workflows/ci-cd.yml`](.github/workflows/ci-cd.yml) automates continuous integration and container build verification.

```mermaid
flowchart LR
    A["Developer Pushes Code\nor Opens PR to main"] --> B["GitHub Actions Trigger\n(ci-cd.yml)"]
    B --> C["Job 1: Automated Tests\n• Setup Node.js 20\n• Run npm ci\n• Run npm test (Jest + Supertest)"]
    C -->|"All 13 Tests Pass"| D["Job 2: Docker Build & Smoke Check\n• Build eventhub-app:latest\n• Start Container on Port 3000\n• Verify GET /api/health returns 200"]
```

### Distinction Between CI Verification, Image Publishing, and Deployment
- **CI Verification (Automated in GitHub Actions)**: Every push or pull request to `main` installs exact dependencies from `package-lock.json` via `npm ci`, runs the 13 Jest + Supertest integration tests, builds the production Docker image, starts a test container on the runner, and verifies `/api/health`.
- **Image Publishing (Optional Extension)**: Pushing built images to Docker Hub or GitHub Container Registry (GHCR) after CI passes.
- **Actual Deployment (Local Docker Host)**: Running `docker compose up -d --build` on the target host machine to serve traffic on `localhost:3000` with persistent volume storage.

---

## 10. Testing Instructions

Run the automated test suite locally:
```bash
npm test
```

### Test Coverage Breakdown (`tests/app.test.js`)
1. **Health & Metrics Endpoints**:
   - `GET /api/health` returns `200 OK` and `{"status": "healthy", "database": "connected"}`.
   - `GET /api/stats` returns accurate aggregate counts.
2. **Event Creation & Input Validation**:
   - `POST /api/events` creates a valid event (`201 Created`).
   - Rejects missing required fields (`400 Bad Request`).
   - Rejects zero or negative capacity (`400 Bad Request`).
3. **Event Retrieval**:
   - `GET /api/events` lists all events with computed `registered_count` and `available_seats`.
   - `GET /api/events/:id` returns single event or `404 Not Found`.
4. **Event Update & Deletion**:
   - `PUT /api/events/:id` updates event attributes and validates capacity against existing registrations.
   - `DELETE /api/events/:id` deletes the event and cascades registrations.
5. **Participant Registration & Business Rules**:
   - `POST /api/registrations` registers a participant and decrements available seats (`201 Created`).
   - Prevents duplicate registrations for the same event with case-insensitive email matching (`409 Conflict`).
   - Prevents registrations once event capacity is reached (`400 Bad Request`).
   - Rejects malformed email addresses and missing required fields (`400 Bad Request`).

---

## 11. Screenshots Section

When demonstrating or submitting your lab report, you can capture and place screenshots in a `docs/screenshots/` folder:

1. **Browse Events Dashboard**: Shows real-time telemetry counters, category filter, and available seat badges.
2. **Participant Registration & Confirmation**: Shows form validation and immediate registration confirmation receipt with Registration ID.
3. **Admin Panel & Participant Roster**: Shows event creation/editing and the filterable participant table.
4. **GitHub Actions Passing Workflow**: Shows green checkmarks for both `Automated Unit & Integration Tests` and `Build & Verify Docker Image`.

---

## 12. Future Scope

- **Role-Based Admin Authentication**: Add JWT or session authentication for administrative routes when deploying beyond local laboratory demonstrations.
- **Automated Container Registry Publishing**: Push verified images to GitHub Container Registry (`ghcr.io`) or Docker Hub during release tags.
- **Email & QR Ticket Notifications**: Send SMTP confirmation emails with downloadable QR check-in passes.
- **CSV / Excel Roster Export**: Allow faculty coordinators to download event attendance sheets directly from the Admin panel.
