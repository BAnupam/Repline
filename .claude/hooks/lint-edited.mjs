// PostToolUse hook (Edit|Write). Playbook play 6: fast, file-scoped feedback after every edit.
// Lints the edited TypeScript file in app/src; exit 2 feeds the errors back to Claude.
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const input = JSON.parse(await new Promise((r) => {
  let s = '';
  process.stdin.on('data', (c) => (s += c));
  process.stdin.on('end', () => r(s || '{}'));
}));
const file = input?.tool_input?.file_path ?? '';
const norm = file.replace(/\\/g, '/');
if (!/\/app\/(src|scripts|modules)\/.*\.(ts|tsx)$/.test(norm)) process.exit(0);

const appDir = norm.slice(0, norm.indexOf('/app/') + 4);
try {
  execFileSync(process.platform === 'win32' ? 'npx.cmd' : 'npx',
    ['eslint', '--no-warn-ignored', path.relative(appDir, norm)],
    { cwd: appDir, encoding: 'utf8', stdio: 'pipe', shell: process.platform === 'win32' });
} catch (e) {
  console.error(`ESLint found problems in ${norm}:\n${e.stdout ?? ''}${e.stderr ?? ''}`);
  process.exit(2);
}
process.exit(0);
