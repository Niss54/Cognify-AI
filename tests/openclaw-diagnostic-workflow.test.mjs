import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  MOTION_FOLLOW_UP_GOALS,
  buildHandoffPayload,
  runDiagnose,
  runHandoff,
  runGenerate,
} from '../skills/cognify-ai/scripts/diagnostic-workflow.mjs';

function makeTempState() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cognify-claw-'));
  return { dir, statePath: path.join(dir, 'state.json') };
}

test('diagnose flags repeated higher-line pattern and keeps tank arithmetic separate', () => {
  const { dir, statePath } = makeTempState();
  try {
    const out = runDiagnose(
      { first: 'A', rule: 'height', second: 'B', tank: 'A', rates: [3, 1] },
      statePath,
      'https://cognifier.in',
    );
    assert.equal(out.mode, 'local-deterministic');
    assert.equal(out.modelCalls, 0);
    assert.equal(out.repeatedHigherLine, true);
    assert.equal(out.verifiedArithmetic, true);
    assert.equal(out.goalKey, 'delayed');
    assert.equal(out.carriesStudentAnswers, false);
    assert.equal(out.handoffUrl, 'https://cognifier.in/?motion=delayed');
    assert.equal(out.presetPrompt, MOTION_FOLLOW_UP_GOALS.delayed);

    // Ensure handoff URL carries zero raw answers.
    assert.equal(out.handoffUrl.includes('height'), false);
    assert.equal(out.handoffUrl.includes('rates'), false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('diagnose routes wrong tank choice to compare and wrong arithmetic to units', () => {
  const { dir, statePath } = makeTempState();
  try {
    const compareOut = runDiagnose(
      { first: 'A', rule: 'height', second: 'B', tank: 'B', rates: [3, 1] },
      statePath,
    );
    assert.equal(compareOut.goalKey, 'compare');
    assert.equal(compareOut.handoffUrl, 'https://cognifier.in/?motion=compare');

    const unitsOut = runDiagnose(
      { first: 'A', rule: 'slope', second: 'A', tank: 'A', rates: [2, 1] },
      statePath,
    );
    assert.equal(unitsOut.goalKey, 'units');
    assert.equal(unitsOut.verifiedArithmetic, false);
    assert.equal(unitsOut.handoffUrl, 'https://cognifier.in/?motion=units');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('diagnose rejects invalid inputs fail-closed', () => {
  const { dir, statePath } = makeTempState();
  try {
    assert.throws(
      () => runDiagnose({ first: 'X', rule: 'height', second: 'B', tank: 'A', rates: [3, 1] }, statePath),
      /Incomplete responses/,
    );
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('handoff confirms saved preset goal without exposing student answers', () => {
  const { dir, statePath } = makeTempState();
  try {
    runDiagnose({ first: 'A', rule: 'height', second: 'B', tank: 'B', rates: [0, 0] }, statePath);
    const unconfirmed = runHandoff(statePath, { confirm: false });
    assert.equal(unconfirmed.confirmed, false);
    assert.equal(unconfirmed.carriesStudentAnswers, false);

    const confirmed = runHandoff(statePath, { confirm: true, baseUrl: 'https://cognifier.in/' });
    assert.equal(confirmed.confirmed, true);
    assert.equal(confirmed.handoffUrl, 'https://cognifier.in/?motion=compare');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('generate enforces --confirm and returns mock state without student answers', async () => {
  const { dir, statePath } = makeTempState();
  try {
    runDiagnose({ first: 'A', rule: 'height', second: 'B', tank: 'A', rates: [3, 1] }, statePath);

    await assert.rejects(
      () => runGenerate({ confirm: false, mock: true, statePath }),
      (err) => err.code === 'CONFIRMATION_REQUIRED',
    );

    const job = await runGenerate({
      confirm: true,
      mock: true,
      baseUrl: 'http://localhost:3000',
      statePath,
    });
    assert.equal(job.mock, true);
    assert.equal(job.status, 'completed');
    assert.equal(job.goalKey, 'delayed');
    assert.deepEqual(job.requestSent, { requirement: MOTION_FOLLOW_UP_GOALS.delayed });
    assert.equal(job.carriesStudentAnswers, false);
    assert.match(job.classroomUrl, /^http:\/\/localhost:3000\/classroom\/run-mock-delayed-/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('buildHandoffPayload rejects non-http protocols', () => {
  assert.throws(
    () => buildHandoffPayload({ goal: 'compare', evidence: 'ok', repeated: false, verified: false }, 'javascript:alert(1)'),
    /http:\/\//,
  );
});
