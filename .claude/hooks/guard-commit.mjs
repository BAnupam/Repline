// PreToolUse hook (Bash). Playbook play 6: keep personal data and keys out of a public repo.
// Blocks `git add` of forbidden paths and `git commit` when staged files contain them.
// Exit code 2 blocks the tool call; stderr explains why.
import { execSync } from 'node:child_process';

const input = JSON.parse(await new Promise((r) => {
  let s = '';
  process.stdin.on('data', (c) => (s += c));
  process.stdin.on('end', () => r(s || '{}'));
}));
const command = input?.tool_input?.command ?? '';
if (!/\bgit\s+(add|commit)\b/.test(command)) process.exit(0);

const FORBIDDEN_PATH = /(\.csv|\.env(\..*)?|\.keystore|\.jks|\.p12|\.pem)$/i;
const IMAGE = /\.(png|jpe?g|webp|heic)$/i;
const ALLOWED_IMAGE = /^(app\/assets\/|cast-editorial\.png$)/;
const KEY = /(AIza[0-9A-Za-z_-]{35}|sk-ant-[0-9A-Za-z_-]{20,}|sk-(proj-)?[0-9A-Za-z_-]{32,})/;

const block = (why) => {
  console.error(`Blocked by .claude/hooks/guard-commit.mjs: ${why}\n` +
    'Personal data (Hevy exports, meal photos) and API keys must never enter this public repo. ' +
    'Unstage the file, or ask the owner if this is intentional.');
  process.exit(2);
};

if (/\bgit\s+add\b/.test(command)) {
  for (const token of command.split(/\s+/)) {
    if (FORBIDDEN_PATH.test(token)) block(`"${token}" looks like personal data or a secret.`);
  }
  process.exit(0);
}

// git commit: inspect what is staged.
let files = [];
let diff = '';
try {
  files = execSync('git diff --cached --name-only', { encoding: 'utf8' }).split('\n').filter(Boolean);
  diff = execSync('git diff --cached -U0', { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
} catch {
  process.exit(0); // not a repo or nothing staged; let git report it
}
for (const f of files) {
  if (FORBIDDEN_PATH.test(f)) block(`staged file "${f}" looks like personal data or a secret.`);
  if (IMAGE.test(f) && !ALLOWED_IMAGE.test(f)) block(`staged image "${f}" is outside app/assets/ (could be a meal photo).`);
}
const added = diff.split('\n').filter((l) => l.startsWith('+') && !l.startsWith('+++'));
const hit = added.find((l) => KEY.test(l));
if (hit) block('a staged line looks like an API key.');
process.exit(0);
