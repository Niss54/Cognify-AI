# Contributing to Cognify AI

Thank you for your interest in contributing to **Cognify AI** (built by **NISS**)!

## Development Setup

### Prerequisites
- **Node.js** `>= 22`
- **pnpm** `10.x`

### Local Setup
```bash
pnpm install
cp .env.example .env.local
pnpm run build:packages
pnpm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Project Structure
- `app/` — Next.js 16 App Router pages and API routes
- `components/` — React 19 UI, workbench, and scene renderer components
- `lib/` — Server persistence, Neon DB/Auth/Storage, AI routing, and agent runtime
- `packages/@cognify-ai/` — Workspace packages (`dsl`, `geometry`, `renderer`, `editor`, `importer`, `generation`, `storage`, `exporter`)
- `render-service/` — Isolated Node + Chromium + FFmpeg service for video/preview rendering
- `tests/` — Vitest unit and integration test suites

## Submitting Changes
1. Fork the repository and create a new branch from `main`.
2. Make your changes and add or update tests where appropriate.
3. Verify builds and tests:
   ```bash
   pnpm run build:packages
   pnpm run build
   ```
4. Open a Pull Request using the PR template with a clear description of your changes.
