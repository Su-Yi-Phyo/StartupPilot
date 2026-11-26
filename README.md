# StartupPilot

StartupPilot is a web application that helps founders turn an early-stage idea into a structured startup plan. It brings idea validation, business model planning, MVP prioritization, financial feasibility, and development roadmapping into one project workspace.

## Features

- **Idea Validation** — Save an idea assessment, review its scores and analysis, compare evaluation history, and track assumptions with evidence from tests you conduct.
- **Business Model Canvas** — Build and edit the nine sections of a business model, review AI suggestions, and model basic financial scenarios.
- **MVP Planner** — Define release scope, manage and prioritize features, estimate RICE scores, and review AI-generated planning suggestions before applying them.
- **Development Roadmap** — Organize saved MVP features into milestones, track their status, and review proposed sequencing before applying it.
- **Project Dashboard** — View project status and planning progress in one place.

AI-generated output is planning assistance, not verified market research. Review suggestions before applying them and validate assumptions with real customers.

## Technology

- Frontend: React, TypeScript, and Vite
- Backend: NestJS and TypeScript
- Database: PostgreSQL
- AI: Gemini API
- Local development: Docker Compose

## Requirements

- Docker Desktop with Docker Compose
- A Gemini API key for AI-powered features
- Gmail credentials if email verification is enabled

## Configuration

Create a local `.env` file from the example:

```powershell
Copy-Item .env.example .env
```

Edit `.env` and set the required values:

- `POSTGRES_PASSWORD` — password for the local PostgreSQL database
- `JWT_SECRET` — a long, random secret used to sign authentication tokens
- `GEMINI_API_KEY` — Gemini API key for AI features

For email verification, configure `GMAIL_USER` and `GMAIL_APP_PASSWORD`. The Gmail account must have 2-Step Verification enabled and use an app password.

Use `.env.example` as a list of supported settings. Never commit `.env` or put real credentials in the repository.

## Run locally with Docker

From the project root, start the services:

```powershell
docker compose up --build
```

When the services are ready, open:

- App: <http://localhost:5173>
- Backend API: <http://localhost:3000>

To stop the services, press `Ctrl+C`. You can also run:

```powershell
docker compose down
```

The PostgreSQL database uses a Docker volume so local data persists when containers stop. Avoid `docker compose down -v` unless you intend to delete that database data.

## Run without Docker

The frontend and backend can also be run separately. Install dependencies in each directory, configure the environment variables, and ensure PostgreSQL is running and reachable by the backend.

Backend:

```powershell
cd backend
npm ci
npm run start:dev
```

Frontend, in a separate terminal:

```powershell
cd frontend
npm ci
npm run dev
```

The frontend development server is available at <http://localhost:5173>. Configure the backend database and authentication settings in the environment used to start the backend.

## Project structure

```text
.
├── backend/       NestJS API, application modules, and database migrations
├── frontend/      React application and UI
├── compose.yaml   Local Docker Compose services
├── .env.example   Environment variable template
└── ARCHITECTURE.md
```

Generated output, dependencies, local environment files, temporary documents, and diagnostic artifacts are not part of the shared source.

## Team access

This repository is private. The repository owner can invite teammates through **Settings → Collaborators** on GitHub. Each teammate should clone the repository and create their own local `.env` from `.env.example`.

## Security

- Do not commit API keys, Gmail app passwords, database passwords, JWT secrets, or other credentials.
- Keep `.env` local and share secrets through a secure channel.
- Use test data when evaluating the application.