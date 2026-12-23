# Diagnostic Workflow (Motion Lab -> OpenClaw -> Studio)

This optional OpenClaw workflow connects Cognify AI's deterministic local **Motion Lab** diagnostic engine (`public/motion/engine.js`) to **Cognify AI Studio** (`/api/generate-classroom`) while keeping student responses strictly on the local device.

## Privacy & Confirmation Guarantees

- **Zero model calls for diagnosis:** `diagnose` evaluates `{ first, rule, second, tank, rates }` locally using `public/motion/engine.js`.
- **Zero student answers leave the device:** Raw student answers stay inside `.openclaw-state/cognify-diagnostic.json` (local state only). Only one preset goal key (`compare`, `units`, or `delayed`) and its generic teacher prompt from `lib/motion/follow-up-goals.ts` are used for handoff or generation.
- **Explicit confirmation gate:** `generate` refuses to run unless `--confirm` is passed after the teacher reviews `presetPrompt`.
- **No secret leakage:** Auth tokens are read only from an environment variable name (`--auth-env`), never passed on the command line or written to state.

## Commands

Run from the repository root (Node.js `>= 22.19.0`, zero extra dependencies):

```bash
# 1. Diagnose locally (no LLM calls, no network)
node skills/cognify-ai/scripts/diagnostic-workflow.mjs diagnose \
  --input '{"first":"A","rule":"height","second":"B","tank":"A","rates":[3,1]}'

# 2. Review and confirm the redacted preset handoff
node skills/cognify-ai/scripts/diagnostic-workflow.mjs handoff --confirm

# 3. Verify Studio health & capabilities
node skills/cognify-ai/scripts/diagnostic-workflow.mjs check-server \
  --url https://cognifier.in

# 4a. Sandbox simulation (no server or API keys required)
node skills/cognify-ai/scripts/diagnostic-workflow.mjs generate \
  --confirm --mock --url http://localhost:3000

# 4b. Real submission against a configured Cognify AI instance
node skills/cognify-ai/scripts/diagnostic-workflow.mjs generate \
  --confirm --url http://localhost:3000 --auth-env COGNIFY_ACCESS_CODE
```

## Response Handling

When returning a generated or handoff URL, print the raw absolute URL on its own line with no markdown link syntax or code formatting (per `SKILL.md`).
