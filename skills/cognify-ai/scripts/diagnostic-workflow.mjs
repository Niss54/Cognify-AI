#!/usr/bin/env node
/**
 * Cognify AI — OpenClaw Privacy-Preserving Diagnostic Workflow
 *
 * Bridges Cognify AI's deterministic local Motion Lab engine (public/motion/engine.js)
 * with Cognify AI Studio's server-side classroom generation API using OpenClaw's
 * confirmation-heavy, state-preserving SOP.
 *
 * Privacy boundary:
 * - Student responses are evaluated locally on the device and written only to
 *   the local OpenClaw state file (gitignored).
 * - Only one of the three preset teaching goal keys ('compare' | 'units' | 'delayed')
 *   and its generic prompt text ever cross into Studio or /api/generate-classroom.
 * - Zero API keys or secrets are read from CLI arguments or persisted in state.
 */

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..', '..', '..');
const require = createRequire(import.meta.url);
const Motion = require(path.join(REPO_ROOT, 'public', 'motion', 'engine.js'));

// Mirrors lib/motion/follow-up-goals.ts (zero student answers included).
export const MOTION_FOLLOW_UP_GOALS = Object.freeze({
  compare:
    'Draw two distance graphs with equal slopes and different starting distances. Ask who is ahead and who is faster.',
  units:
    'Use a tank filling problem to distinguish litres from litres per minute. Ask for both changes over the same interval.',
  delayed:
    'Tomorrow, ask students to compare two plants that start at different heights. Have them explain which grows faster without a graph.',
});

const DEFAULT_STATE_PATH = path.join(REPO_ROOT, '.openclaw-state', 'cognify-diagnostic.json');

function ensureDirFor(filePath) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
}

function readState(statePath) {
  if (!fs.existsSync(statePath)) return {};
  return JSON.parse(fs.readFileSync(statePath, 'utf8'));
}

function writeState(statePath, next) {
  ensureDirFor(statePath);
  fs.writeFileSync(statePath, JSON.stringify(next, null, 2) + '\n', 'utf8');
}

function parseArgs(argv) {
  const [command = 'help', ...rest] = argv;
  const flags = {};
  for (let i = 0; i < rest.length; i += 1) {
    const token = rest[i];
    if (!token.startsWith('--')) continue;
    const key = token.slice(2);
    const next = rest[i + 1];
    if (!next || next.startsWith('--')) {
      flags[key] = true;
    } else {
      flags[key] = next;
      i += 1;
    }
  }
  return { command, flags };
}

function normalizeBaseUrl(rawUrl) {
  const parsed = new URL(rawUrl);
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error('URL must use http:// or https://');
  }
  return parsed.origin + parsed.pathname.replace(/\/+$/, '');
}

export function buildHandoffPayload(report, baseUrl = 'https://cognifier.in') {
  const goalKey = report.goal;
  const presetPrompt = MOTION_FOLLOW_UP_GOALS[goalKey];
  if (!presetPrompt) {
    throw new Error(`Unsupported goal key: ${goalKey}`);
  }
  const cleanBase = normalizeBaseUrl(baseUrl);
  const handoffUrl = `${cleanBase}/?motion=${encodeURIComponent(goalKey)}`;
  return {
    goalKey,
    presetPrompt,
    handoffUrl,
    evidenceSummary: report.evidence,
    repeatedHigherLine: report.repeated,
    verifiedArithmetic: report.verified,
    carriesStudentAnswers: false,
  };
}

export function runDiagnose(inputPayload, statePath = DEFAULT_STATE_PATH, baseUrl = 'https://cognifier.in') {
  const report = Motion.report(inputPayload);
  const handoff = buildHandoffPayload(report, baseUrl);
  const state = readState(statePath);
  const updated = {
    ...state,
    updatedAt: new Date().toISOString(),
    localOnlyDiagnosis: {
      // Kept strictly on device; never sent to Studio or external APIs.
      first: report.first,
      rule: report.rule,
      second: report.second,
      tank: report.tank,
      rates: report.rates,
    },
    handoff,
    confirmed: false,
  };
  writeState(statePath, updated);
  return {
    mode: 'local-deterministic',
    modelCalls: 0,
    ...handoff,
    nextStep: 'Review presetPrompt and run handoff --confirm or generate --confirm.',
  };
}

export function runHandoff(statePath = DEFAULT_STATE_PATH, { confirm = false, baseUrl } = {}) {
  const state = readState(statePath);
  if (!state.handoff) {
    throw new Error('No saved diagnosis found. Run `diagnose` first.');
  }
  const goalKey = state.handoff.goalKey;
  const presetPrompt = MOTION_FOLLOW_UP_GOALS[goalKey];
  if (!presetPrompt) {
    throw new Error(`Invalid goal key in state: ${goalKey}`);
  }
  const cleanBase = normalizeBaseUrl(baseUrl || new URL(state.handoff.handoffUrl).origin);
  const handoffUrl = `${cleanBase}/?motion=${encodeURIComponent(goalKey)}`;
  const next = {
    ...state,
    updatedAt: new Date().toISOString(),
    handoff: {
      ...state.handoff,
      handoffUrl,
      presetPrompt,
      carriesStudentAnswers: false,
    },
    confirmed: Boolean(confirm),
  };
  writeState(statePath, next);
  return {
    confirmed: Boolean(confirm),
    goalKey,
    presetPrompt,
    handoffUrl,
    carriesStudentAnswers: false,
    message: confirm
      ? 'Teacher confirmed preset goal handoff. Safe to open handoffUrl or run generate --confirm.'
      : 'Review the presetPrompt above, then re-run with --confirm before generating.',
  };
}

async function fetchJson(url, options = {}) {
  const res = await fetch(url, options);
  const text = await res.text();
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = { raw: text.slice(0, 300) };
  }
  return { ok: res.ok, status: res.status, body };
}

export async function checkServer(baseUrl, authToken) {
  const cleanBase = normalizeBaseUrl(baseUrl);
  const headers = authToken ? { Authorization: `Bearer ${authToken}` } : {};
  const health = await fetchJson(`${cleanBase}/api/health`, { headers });
  const capabilities = await fetchJson(`${cleanBase}/api/generate-classroom/capabilities`, { headers });
  return {
    url: cleanBase,
    health: { ok: health.ok, status: health.status, body: health.body },
    capabilities: { ok: capabilities.ok, status: capabilities.status, body: capabilities.body },
  };
}

export async function runGenerate({
  goalKey,
  confirm = false,
  mock = false,
  baseUrl = 'http://localhost:3000',
  authEnv,
  statePath = DEFAULT_STATE_PATH,
}) {
  if (!confirm) {
    const err = new Error('Refusing state-changing generation without explicit --confirm.');
    err.code = 'CONFIRMATION_REQUIRED';
    throw err;
  }
  const state = readState(statePath);
  const resolvedGoal = goalKey || state?.handoff?.goalKey;
  const presetPrompt = MOTION_FOLLOW_UP_GOALS[resolvedGoal];
  if (!presetPrompt) {
    throw new Error('Provide --goal <compare|units|delayed> or run `diagnose` first.');
  }

  if (mock) {
    const runId = `run-mock-${resolvedGoal}-${Date.now()}`;
    const steps = ['queued', 'outline', 'agents', 'scenes', 'completed'];
    const classroomUrl = `${normalizeBaseUrl(baseUrl)}/classroom/${runId}`;
    const job = {
      mock: true,
      runId,
      status: 'completed',
      steps,
      goalKey: resolvedGoal,
      requestSent: { requirement: presetPrompt },
      carriesStudentAnswers: false,
      classroomUrl,
      completedAt: new Date().toISOString(),
    };
    writeState(statePath, { ...state, updatedAt: job.completedAt, lastJob: job });
    return job;
  }

  const cleanBase = normalizeBaseUrl(baseUrl);
  const token = authEnv ? process.env[authEnv] : undefined;
  if (authEnv && !token) {
    throw new Error(`Environment variable ${authEnv} is not set.`);
  }
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  // Strictly send only the documented field (`requirement`) — never student answers or model overrides.
  const submit = await fetchJson(`${cleanBase}/api/generate-classroom`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ requirement: presetPrompt }),
  });
  if (!submit.ok) {
    throw new Error(`Generation submission failed (${submit.status}): ${JSON.stringify(submit.body)}`);
  }

  const job = {
    mock: false,
    runId: submit.body?.runId || submit.body?.jobId,
    status: submit.body?.status || 'queued',
    pollUrl: submit.body?.pollUrl || `${cleanBase}/api/generate-classroom/${submit.body?.jobId}`,
    pollIntervalMs: submit.body?.pollIntervalMs || 5000,
    goalKey: resolvedGoal,
    requestSent: { requirement: presetPrompt },
    carriesStudentAnswers: false,
    submittedAt: new Date().toISOString(),
  };
  writeState(statePath, { ...state, updatedAt: job.submittedAt, lastJob: job });
  return job;
}

async function main() {
  const { command, flags } = parseArgs(process.argv.slice(2));
  const statePath = typeof flags.state === 'string' ? path.resolve(flags.state) : DEFAULT_STATE_PATH;
  const baseUrl = typeof flags.url === 'string' ? flags.url : undefined;

  if (command === 'help' || flags.help) {
    console.log(`Cognify AI OpenClaw Diagnostic Workflow

Commands:
  diagnose --input '<json>' [--url https://cognifier.in] [--state path]
  handoff  [--confirm] [--url https://cognifier.in] [--state path]
  check-server --url https://cognifier.in [--auth-env COGNIFY_ACCESS_CODE]
  generate [--goal compare|units|delayed] --confirm [--mock] [--url http://localhost:3000] [--auth-env VAR] [--state path]
  status   [--state path]`);
    return;
  }

  if (command === 'diagnose') {
    if (typeof flags.input !== 'string') {
      throw new Error('Missing --input JSON string or file path.');
    }
    const raw = (fs.existsSync(flags.input) ? fs.readFileSync(flags.input, 'utf8') : flags.input).replace(/^\uFEFF/, '');
    const payload = JSON.parse(raw);
    const out = runDiagnose(payload, statePath, baseUrl || 'https://cognifier.in');
    console.log(JSON.stringify(out, null, 2));
    return;
  }

  if (command === 'handoff') {
    const out = runHandoff(statePath, { confirm: Boolean(flags.confirm), baseUrl });
    console.log(JSON.stringify(out, null, 2));
    return;
  }

  if (command === 'check-server') {
    if (!baseUrl) throw new Error('Missing --url');
    const authEnv = typeof flags['auth-env'] === 'string' ? flags['auth-env'] : undefined;
    const token = authEnv ? process.env[authEnv] : undefined;
    const out = await checkServer(baseUrl, token);
    console.log(JSON.stringify(out, null, 2));
    return;
  }

  if (command === 'generate') {
    const out = await runGenerate({
      goalKey: typeof flags.goal === 'string' ? flags.goal : undefined,
      confirm: Boolean(flags.confirm),
      mock: Boolean(flags.mock),
      baseUrl: baseUrl || 'http://localhost:3000',
      authEnv: typeof flags['auth-env'] === 'string' ? flags['auth-env'] : undefined,
      statePath,
    });
    console.log(JSON.stringify(out, null, 2));
    if (out.classroomUrl) {
      // Match SKILL.md rule: print raw absolute URL on its own line.
      console.log('');
      console.log(out.classroomUrl);
    }
    return;
  }

  if (command === 'status') {
    const state = readState(statePath);
    console.log(
      JSON.stringify(
        {
          hasDiagnosis: Boolean(state.handoff),
          confirmed: Boolean(state.confirmed),
          handoff: state.handoff || null,
          lastJob: state.lastJob || null,
        },
        null,
        2,
      ),
    );
    return;
  }

  throw new Error(`Unknown command: ${command}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  main().catch((err) => {
    console.error(`ERROR${err.code ? ` [${err.code}]` : ''}: ${err.message}`);
    process.exit(1);
  });
}
