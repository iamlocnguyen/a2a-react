# A2A Task Manager — React Client (`a2a-react`)

Task Manager web UI built with **React 19.3.1**, **Vite 8.4.0**, **TypeScript**, and **Tailwind CSS v4**.

## Prerequisites

- **Node.js:** 24 LTS (`node -v`)
- **API Server:** `a2a-spring-boot` running on `http://localhost:8080` (or configured via `VITE_API_BASE_URL`)

## Quick Start

### 1. Install dependencies

```powershell
npm install
```

### 2. Optional environment override

Copy `.env.example` to `.env` if you need a custom API origin (leave empty in development to use Vite's `/api` proxy to `http://localhost:8080`):

```powershell
Copy-Item .env.example .env
```

### 3. Run dev server

```powershell
npm run dev
```

Runs at `http://localhost:5173` and proxies `/api/*` to `http://localhost:8080`.

## Verification Commands

```powershell
npm run typecheck
npm run lint
npm test
npm run build
```

## API Contract (`a2a-spring-boot`)

Expects the Spring Boot service (`src/types/task.ts`) to expose:
- `GET /api/tasks` (`status`, `priority`, `q`, `page`, `size`) → `PageResponse<TaskItem>`
- `POST /api/tasks`, `PUT /api/tasks/{id}`, `PATCH /api/tasks/{id}/status`, `DELETE /api/tasks/{id}`
- `/api/agent/chat`, `/api/agent/tools`, `/api/agent/card`, `/api/agent/memories`, `/api/agent/peers`, `/api/agent/peers/{id}/refresh`
- Errors formatted as RFC 9457 `ProblemDetail` (`title`, `status`, `detail`, `errors`).
