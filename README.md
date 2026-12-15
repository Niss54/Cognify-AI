# Cognify AI | Interactive classroom

**ConstructEd 2026 (Primary Entry — Full Studio featuring Motion Lab)** · [Live App](https://cognifier.in/) · [Motion Lab](https://cognifier.in/motion/index.html) · [Demo video (Studio)](https://youtu.be/FqiE2mQkjD0) · [Motion Lab video](https://youtu.be/X3y8pVRzeqE) · [Local MP4](devpost/studio/Cognify-AI-Studio.mp4) · [Judge guide](devpost/studio/START-HERE.md) · [Interactive race](devpost/studio/Rover-Race.html) · [Offline Motion Lab](devpost/studio/Motion-Lab.html)

Open Cognify AI and choose **Import Classroom** to load [the five-scene classroom](devpost/studio/Rover-Classroom.zip). Start with a prediction, replay the experiment, compare evidence and try the water tank quiz. The [slide deck](devpost/studio/Rover-Lesson.pptx) has placeholders for interactive activities.

Two students can pick the faster rover for different reasons. Change who starts ahead and ask them to predict again. Replay the crossing, test the idea with water tanks and review the evidence in the teacher report.

Open [devpost/studio/Motion-Lab.html](devpost/studio/Motion-Lab.html) directly in a browser (no sign-in required), or use the **Motion Lab** pill on [https://cognifier.in/](https://cognifier.in/) (`/motion/index.html`), which passes a preset teaching goal back to the studio via `/?motion=<goal>`.

## Studio

The Next.js multi-agent classroom studio powers full AI course generation and interactive playback, while **Motion Lab** also runs independently in the browser.

<p align="center">
  <img src="assets/banner.png" alt="Cognify AI — Multi-Agent Interactive Classroom Platform" width="760"/>
</p>

<h1 align="center">Cognify AI</h1>

<p align="center">
  <strong>Turn any topic, question, or handout into a live, multi-agent interactive classroom — built by NISS.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Built_by-NISS-0F172A?style=for-the-badge" alt="Built by NISS"/>
  <img src="https://img.shields.io/badge/Railway-Always_On_Backend-0B0D0E?style=flat-square&logo=railway&logoColor=white" alt="Railway Ready"/>
  <img src="https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=next.js" alt="Next.js 16"/>
  <img src="https://img.shields.io/badge/React-19-20232A?style=flat-square&logo=react" alt="React 19"/>
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript 5"/>
  <img src="https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS 4"/>
  <img src="https://img.shields.io/badge/PostgreSQL-Persistence-4169E1?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL"/>
</p>

<p align="center">
  <a href="./README.md">English</a> · <a href="./README-hi.md">हिन्दी</a> · <a href="./README-zh.md">简体中文</a> · <a href="./README-es.md">Español</a> · <a href="./README-ja.md">日本語</a> · <a href="./README-fr.md">Français</a> · <a href="./CONSTRUCTED_2026.md">ConstructEd 2026 Hackathon Guide</a>
</p>

---

## Earlier studio features

Modern learning tools routinely reward *fast right answers* while leaving shallow conceptual understanding unchecked. **Cognify AI** approaches learning from the opposite direction: instead of handing learners static answers or passive video lectures, it synthesizes a complete **multi-agent interactive classroom** tailored to a learner's topic, uploaded PDF/handout, or project goal.

Cognify AI directly addresses all three thematic pillars of **[ConstructEd 2026](https://constructed-2026.devpost.com/)** (*"Build beyond the right answer to construct a new educational future"*):

| ConstructEd Pillar | How Cognify AI Delivers It |
| --- | --- |
| **Understand & Diagnose** | Generates diagnostic quizzes (single-choice, multi-select, short-answer) with AI grading and targeted explanations, tracks learner runtime state across scenes, and lets learners question specific slide elements or live simulation DOM states during discussion. |
| **Explain & Explore** | Produces visual slides synced with live spotlight/laser visual cues, SVG whiteboard derivations, 3D WebGL scenes, interactive HTML physics/CS simulations, mind maps, coding sandboxes, and procedural vocational training workflows. |
| **Support & Empower** | Pairs learners with an AI Teacher and simulated AI Classmates (e.g., curious questioner, synthesizer, note-taker) in Socratic discussions, plus milestone-driven **Project-Based Learning (PBL)** workspaces with sandboxed project files, checkpoints, and reflective learning reports. |

> See [CONSTRUCTED_2026.md](./CONSTRUCTED_2026.md) for the complete Devpost submission write-up, judging rubric mapping, AI disclosure, and setup checklist.

---

## Showcase & Interactive Modes

<table>
<tr>
<td width="50%" valign="top">

**Python From Zero to First Programs**

<img src="assets/python.gif" width="100%" alt="Cognify AI Python classroom demo"/>

</td>
<td width="50%" valign="top">

**Interactive Strategy & Logic Learning**

<img src="assets/avalon.gif" width="100%" alt="Cognify AI interactive tabletop logic demo"/>

</td>
</tr>
<tr>
<td width="50%" valign="top">

**Technical Paper Walkthroughs**

<img src="assets/deepseek.gif" width="100%" alt="Cognify AI technical research paper walkthrough"/>

</td>
<td width="50%" valign="top">

**Data Analysis & Market Reasoning**

<img src="assets/zhipu-minimax.gif" width="100%" alt="Cognify AI comparative analysis classroom"/>

</td>
</tr>
</table>

### Classroom Scene & Interaction Types

<table>
<tr>
<td width="50%" valign="top">

**Narrated Slides (`slide`)** — Structured visual slides coordinated with real-time speech narration, laser pointers, and spotlight cues.

<img src="assets/slides.gif" width="100%" alt="Narrated slides with visual cues"/>

</td>
<td width="50%" valign="top">

**Diagnostic Quizzes (`quiz`)** — Interactive checks with immediate rubric explanations and server-backed attempt tracking.

<img src="assets/quiz.gif" width="100%" alt="Interactive diagnostic quizzes"/>

</td>
</tr>
<tr>
<td width="50%" valign="top">

**Interactive Simulations (`interactive`)** — Embedded HTML/Canvas/3D explorations with bridged observation state for context-aware tutoring.

<img src="assets/interactive.gif" width="100%" alt="Interactive conceptual simulation"/>

</td>
<td width="50%" valign="top">

**Project-Based Learning (`pbl`)** — Role-based, milestone-guided collaborative projects with sandboxed files, decision gates, and learning reports.

<img src="assets/pbl.gif" width="100%" alt="Project-based learning workspace"/>

</td>
</tr>
</table>

---

## Core Capabilities

- **Two-Stage Classroom Generation (`lib/generation/`)**: Generates editable scene-by-scene outlines first, then builds synchronized slides, quizzes, interactive labs, and PBL milestones with durable background execution.
- **Multi-Agent Discussion & Shared Whiteboard (`lib/chat/pi/`, `components/whiteboard/`)**: Server-driven Pi director loop coordinates the AI Teacher and AI Classmates (`call_agent`), complete with voice dictation, TTS narration, and live SVG whiteboard drawing.
- **Inline Classroom Studio & Editor (`components/edit/`)**: Seamlessly switch between **Learn** and **Edit** mode to directly adjust slide elements, formulas, images, quizzes, and narration scripts with course-level undo/redo.
- **Vocational Task Engine (`lib/prompts/templates/task-engine-outlines/`)**: Suitability-gated procedural training mode generating safety-check, GO/STOP decision, and instrumentation stations for hands-on workflows while falling back to standard concept lessons when appropriate.
- **Portable Exports (`lib/export/`, `render-service/`)**:
  - Editable PowerPoint (`.pptx`)
  - Self-contained offline `.html` classroom player (with inlined assets)
  - Classroom archive packages (`.cognify.zip`)
  - High-fidelity `.mp4` video export rendered via `render-service/` (Chromium + FFmpeg)
- **Broad Model Flexibility (`cognify-ai.yml`)**: Slot-based YAML configuration for OpenAI, Anthropic, Google Gemini, DeepSeek, Qwen, Kimi, MiniMax, xAI Grok, OpenRouter, Amazon Bedrock, Ollama, local ASR/TTS backends (FunASR, VoxCPM2), and web search (Tavily, Exa, Firecrawl, Brave).
- **Multilingual UI (`lib/i18n/locales/`)**: 12 localized UI packs (`en-US`, `zh-CN`, `zh-TW`, `ja-JP`, `ko-KR`, `de-DE`, `fr-FR`, `es-MX`, `pt-BR`, `ru-RU`, `ar-SA`, `vi-VN`) plus bilingual interactive first-run guide courses (`public/guide-course/`).
- **Agent Workbench Skill (`skills/cognify-ai/`)**: Exportable `SKILL.md` SOP skill for OpenClaw and compatible coding/chat agent platforms.

---

## Architecture & Repository Layout

```text
Cognify AI/
├── app/                   # Next.js App Router pages and backend API routes (/api/generate-classroom, /api/chat, /api/persistence, /api/pbl, /api/export-video, ...)
├── components/            # React UI components (workbench, slide renderer & inline editor, whiteboard, quizzes, interactive iframe host, settings)
├── lib/                   # Core logic (playback & action engines, Pi multi-agent runtime, PBL v2/v3, model config, PostgreSQL persistence, exports, i18n)
├── configs/               # Shared themes, shapes, fonts, keyboard shortcuts, and storage constants
├── public/                # Static brand assets, agent avatars, provider icons, and EN/ZH guide courses
├── assets/                # Brand logos, banner, and UI walkthrough media
├── render-service/        # Standalone Chromium + FFmpeg service for durable MP4 classroom video exports
├── skills/cognify-ai/     # Standard SKILL.md agent skill package & export references
├── scripts/               # i18n check, package helpers, DB & example builders
├── tests/                 # Unit and integration tests (Vitest)
├── e2e/                   # End-to-end Playwright specs
└── eval/                  # Evaluation records and test baselines
```

---

## Quick Start (Local Development)

### Prerequisites

- **Node.js** `>= 22.19.0`
- **pnpm** `10.x`
- **PostgreSQL** (`DATABASE_URL` is required for persistence)
- Optional: **Docker / Chromium + FFmpeg** (`render-service/` for `.mp4` video export)
- **Workspace SDK Packages**: `package.json` references `@cognify-ai/*` workspace packages (`dsl`, `storage`, `renderer`, `editor`, `generation`, `importer`, `geometry`, `exporter`, `mathml2omml`, `pptxgenjs`). Make sure `packages/` (or linked npm packages) and `node_modules/` are installed before building or running tests.

### 1. Environment & Model Configuration

```bash
cp .env.example .env.local
cp cognify-ai.example.yml cognify-ai.yml
```

1. Add `DATABASE_URL` in `.env.local` (pointing to your local or hosted PostgreSQL instance).
2. Add your LLM API key (e.g. `OPENAI_API_KEY` or `ANTHROPIC_API_KEY` / `GOOGLE_API_KEY` / `DEEPSEEK_API_KEY`) in `.env.local` and match the `slots` in `cognify-ai.yml`.

Minimal `cognify-ai.yml` example:

```yaml
providers:
  openai:
    preset: openai
    apiKey: ${OPENAI_API_KEY}

slots:
  llm: openai:gpt-5.4-mini
```

### 2. Install & Run

```bash
pnpm install
pnpm dev
```

Open **http://localhost:3000**.

To check translations across all 12 locale files without a full workspace build:

```bash
node scripts/check-i18n-keys.mjs
```

---

## Hosting on Railway (Recommended Over Render)

Because Cognify AI runs persistent background multi-agent loops, SSE classroom streaming, and PostgreSQL state ([instrumentation.ts](./instrumentation.ts)), **Railway** is the recommended cloud host instead of Render's free tier:

- **No cold-start sleep interruptions**: Render free web services spin down after 15 minutes of inactivity, interrupting SSE generation streams and causing slow judge demos; Railway keeps the Node server warm with zero cold-start disconnects.
- **Native PostgreSQL pairing**: Attach a Railway **PostgreSQL** database in the same project and link `DATABASE_URL=${{Postgres.DATABASE_URL}}` over Railway's private network.
- **Zero-config Config-as-Code**: Included [railway.toml](./railway.toml) and production [Dockerfile](./Dockerfile) expose `/api/health` (`GET /api/health`) and bind dynamically to Railway's `$PORT` on `0.0.0.0`.

### Railway Environment Variables

1. Add a **PostgreSQL** database service to your Railway project.
2. Deploy the main repo service (`railway.toml` + `Dockerfile`) once `@cognify-ai/*` workspace packages are linked.
3. Set these variables in the Railway service dashboard:
   - `DATABASE_URL=${{Postgres.DATABASE_URL}}`
   - `OWNER_SINGLE_USER=true` (recommended for hackathon/live demo access)
   - `COGNIFY_AI_SECRET_KEY=<random-32+-char-secret>`
   - `ACCESS_CODE=<optional-passcode>` (optional if you want open judge access)
   - `OPENAI_API_KEY` (or configure providers in UI **Settings -> Model Services** / `cognify-ai.yml`)
4. *(Optional MP4 Video Worker)*: Deploy `render-service/` using [render-service/railway.toml](./render-service/railway.toml) with `RENDER_EGRESS_LOCKDOWN=false` (Railway containers do not grant `CAP_NET_ADMIN`), and set `RENDER_SERVICE_URL` on the main service.

### Neon Serverless Postgres, Object Storage & Auth

Cognify AI also supports a full **Neon** cloud stack (`DATABASE_URL` pooled + `DATABASE_URL_UNPOOLED` for session locks and `LISTEN`/`NOTIFY`, S3-compatible Neon Object Storage via `ASSET_S3_BUCKET=assets` and `AWS_S3_FORCE_PATH_STYLE=1`, plus Neon Auth JWKS verification via `NEON_AUTH_BASE_URL` / `NEON_AUTH_JWKS_URL`). Verify connectivity and idempotent schema bootstrap with:

```bash
node --import tsx --import ./eval/shared/node-conditions.mjs scripts/neon-bootstrap.mjs
```

---

## AI Usage & Development Transparency & Author

- **Project credit** · **NISS**
- **AI Transparency (ConstructEd 2026)**: Generative AI and AI coding assistants were used to assist in classroom agent prompt engineering, UI implementation and refactoring, debugging, static asset synthesis, deployment setup, lesson content drafting, documentation, and demo video production. All runtime behavior, persistence boundaries, and test expectations remain structured around deterministic state machines (`lib/playback/`, `lib/action/`) and schema validation. Motion Lab's diagnostic logic runs deterministically in the browser with no model calls.

---

## ConstructEd 2026 entry

See the [project story](devpost/studio/DEVPOST.md), [narration](devpost/studio/VIDEO-SCRIPT.md) and [evaluation plan](devpost/PILOT.md). Run `npm run test:motion` to test the model and `npm run build:motion` to refresh the offline lesson.

