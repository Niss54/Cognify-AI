// Only print paths and counts. Never echo a matched line or an environment value.
const { execFileSync } = process.getBuiltinModule('node:child_process');
const fs = process.getBuiltinModule('node:fs');
const { createHash } = process.getBuiltinModule('node:crypto');
// Exact synthetic literals used by redaction tests. Other values in those
// files still fail the scan, including changes to the fixtures themselves.
const fixtures = new Map([
  [
    'tests/server/model-config/settings-route.test.ts',
    '28829aa98a2bc7d70d1abd18961ab5b58c735fbae523fc8384350832ff370b80',
  ],
  [
    'tests/store/persisted-store-scopes.test.ts',
    '591923e62ca32dceb1bc7802c4d1d81085fe461758e2f4a702e9e090b2df096d',
  ],
]);
const files = execFileSync(
  'git',
  ['ls-files', '--cached', '--others', '--exclude-standard', '-z'],
  { encoding: 'utf8', maxBuffer: 8e6 },
)
  .split('\0')
  .filter(Boolean);
const fail = [],
  roots = new Map();
const leaked =
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|(?:npg_|nak_live_|nsk_live_|gsk_|sk-|AIza|tvly-|jina_|re_|ghp_|github_pat_|sntrys_)[a-zA-Z0-9_\-]{26,}|postgres(?:ql)?:\/\/[^:\s/]+:[^\s@]{10,}@[^\s/]*\.neon\.tech/i;
const privatePaths =
  /(?:^|\/)(?:\.private|\.local-build|\.neon|\.vercel|node_modules|\.next|\.env(?!\.example$)[^/]*|cognify-ai\.yml)(?:\/|$)|\.(?:dpapi|pem|key|pfx)$/;
let total = 0;
for (const name of files) {
  if (!fs.existsSync(name)) continue;
  const size = fs.statSync(name).size;
  total += size;
  const root = name.split('/')[0];
  roots.set(root, (roots.get(root) || 0) + size);
  if (size >= 100 * 1024 * 1024 || privatePaths.test(name)) {
    fail.push(name);
    continue;
  }
  if (!/\.(ts|tsx|css|html|js|json|mjs|cjs|md|txt|sql|yml|yaml|example|toml|env)$/.test(name))
    continue;
  const raw = fs.readFileSync(name, 'utf8');
  // Reject literal review logins, including credentials inside examples and tests.
  if (
    /\b(?:judge|review-[a-f0-9]{24})@cognifier\.in\b|\bJUDGE_DEMO_PASSWORD\s*=\s*[^\s#]/i.test(raw)
  ) {
    fail.push(name);
    continue;
  }
  for (const hit of raw.matchAll(new RegExp(leaked.source, 'gi'))) {
    if (/^RE_/.test(hit[0]) && /\w/.test(raw[hit.index - 1] || '')) continue;
    if (fixtures.get(name) === createHash('sha256').update(hit[0]).digest('hex')) continue;
    fail.push(name);
    break;
  }
}
console.log(files.length, 'candidates', Math.ceil(total / 1048576), 'MiB');
console.log(
  'Largest directories',
  Array.from(roots)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([n, b]) => [n, Math.ceil(b / 1048576)]),
);
console.log('Review required', fail.length, fail.slice(0, 18));
if (fail.length) process.exitCode = 1;
