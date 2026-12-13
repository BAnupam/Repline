// Builds src/generated/notices.json: licence notices for everything that ships in the APK.
//   node scripts/build-notices.mjs
// Shipped = npm packages in the Android JS bundle (from its source map) + autolinked native
// packages + the Android/Gradle libraries listed below. Run before a release build.
import { execSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

const root = join(dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..');
const nm = join(root, 'node_modules');

// Gradle libraries that ship natively but are not npm packages.
const ANDROID = [
  { name: 'AndroidX libraries (incl. Health Connect client 1.1.0)', license: 'Apache-2.0', copyright: 'Copyright The Android Open Source Project' },
  { name: 'Kotlin standard library and coroutines', license: 'Apache-2.0', copyright: 'Copyright JetBrains s.r.o. and Kotlin Programming Language contributors' },
  { name: 'OkHttp and Okio', license: 'Apache-2.0', copyright: 'Copyright Square, Inc.' },
  { name: 'Fresco', license: 'MIT', copyright: 'Copyright (c) Meta Platforms, Inc. and affiliates.' },
  { name: 'Glide (used by expo-image)', license: 'BSD-2-Clause, MIT and Apache-2.0', copyright: 'Copyright 2014 Google, Inc.' },
  { name: 'SQLite', license: 'Public domain', copyright: 'SQLite is in the public domain.' },
];
const DATA = [
  { name: 'free-exercise-db (exercise names and instructions; images load from GitHub)', license: 'Unlicense (public domain)', copyright: 'yuhonas and contributors' },
];

function pkgOf(path) {
  const m = path.replace(/\\/g, '/').match(/node_modules\/((?:@[^/]+\/)?[^/]+)/g);
  return m ? m[m.length - 1].replace('node_modules/', '') : null;
}

// 1. Packages in the JS bundle.
const out = mkdtempSync(join(tmpdir(), 'repline-notices-'));
execSync(`npx expo export --platform android --source-maps --output-dir "${out}"`, { cwd: root, stdio: 'ignore' });
const names = new Set();
const walk = (d) => readdirSync(d, { withFileTypes: true }).forEach((e) => (e.isDirectory() ? walk(join(d, e.name)) : e.name.endsWith('.map') && JSON.parse(readFileSync(join(d, e.name), 'utf8')).sources.forEach((s) => { const p = pkgOf(s); if (p) names.add(p); })));
walk(out);
rmSync(out, { recursive: true, force: true });

// 2. Autolinked native packages.
const expoMods = JSON.parse(execSync('npx expo-modules-autolinking resolve --platform android --json', { cwd: root, encoding: 'utf8' }));
expoMods.modules.forEach((m) => existsSync(join(nm, m.packageName)) && names.add(m.packageName));
const rnMods = JSON.parse(execSync('npx expo-modules-autolinking react-native-config --platform android --json', { cwd: root, encoding: 'utf8' }));
Object.keys(rnMods.dependencies).forEach((n) => names.add(n));
names.add('react-native');
names.add('hermes-compiler');

// 3. Read each package's licence.
const packages = [];
for (const name of [...names].sort()) {
  const dir = join(nm, name);
  if (!existsSync(join(dir, 'package.json'))) continue;
  const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
  if (pkg.name === 'repline' || name === 'repline-health') continue;
  const file = readdirSync(dir).find((f) => /^(licen[cs]e|copying)(\.(md|txt))?$/i.test(f));
  const license = typeof pkg.license === 'string' ? pkg.license : pkg.license?.type ?? 'See package';
  packages.push({ name, version: pkg.version, license, text: file ? readFileSync(join(dir, file), 'utf8').trim() : null });
}

// Packages without a licence file get the standard text for their SPDX licence.
const MIT = (holder) => `MIT License\n\nCopyright (c) ${holder}\n\nPermission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:\n\nThe above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.`;
// The Apache-2.0 text is read from a package that ships it verbatim.
const APACHE = readFileSync(join(nm, 'typescript/LICENSE.txt'), 'utf8').trim();
for (const p of packages) {
  if (p.text) continue;
  const pkg = JSON.parse(readFileSync(join(nm, p.name, 'package.json'), 'utf8'));
  const author = typeof pkg.author === 'string' ? pkg.author.replace(/\s*<.*>/, '') : pkg.author?.name;
  const holder = author || (p.name.startsWith('@react-native/') || p.name.startsWith('hermes') ? 'Meta Platforms, Inc. and affiliates' : `the ${p.name} authors`);
  if (p.license === 'MIT') p.text = MIT(holder);
  else if (p.license === 'Apache-2.0') p.text = `Copyright ${holder}\n\n${APACHE}`;
}
const apacheId = () => { let i = texts.indexOf(APACHE); if (i < 0) i = texts.push(APACHE) - 1; return i; };

// Deduplicate identical licence texts to keep the bundle small.
const texts = [];
const entries = packages.map((p) => {
  if (!p.text) return { name: p.name, version: p.version, license: p.license, textId: null };
  let i = texts.indexOf(p.text);
  if (i < 0) i = texts.push(p.text) - 1;
  return { name: p.name, version: p.version, license: p.license, textId: i };
});

mkdirSync(join(root, 'src/generated'), { recursive: true });
const textIdFor = (t) => { let i = texts.indexOf(t); if (i < 0) i = texts.push(t) - 1; return i; };
const android = ANDROID.map((a) => ({
  ...a,
  textId: a.license === 'MIT' ? textIdFor(MIT(a.copyright.replace(/^Copyright (\(c\) )?/, ''))) : a.license.includes('Apache') ? apacheId() : null,
}));
writeFileSync(join(root, 'src/generated/notices.json'), JSON.stringify({ packages: entries, texts, android, data: DATA }, null, 0) + '\n');
console.log(`notices: ${entries.length} npm packages, ${texts.length} distinct licence texts, ${ANDROID.length} Android libraries`);
const missing = entries.filter((e) => e.textId === null).map((e) => e.name);
if (missing.length) console.log(`no licence file (licence field used): ${missing.join(', ')}`);
