/**
 * AC1 proof: run the real Hevy import twice against a CSV path into a throwaway in-memory database.
 *   npx tsx scripts/verify-hevy.ts "<path to workouts.csv>"
 * The CSV is personal data: pass its path, never copy it into the repo. Prints counts only.
 */
import { readFileSync } from 'node:fs';

import { importHevyCsv } from '../src/data/repos/hevy-import';
import { listRoutines, listWorkouts } from '../src/data/repos/workouts';
import { makeTestCtx } from '../src/data/test-db';

const path = process.argv[2];
if (!path) {
  console.error('Usage: npx tsx scripts/verify-hevy.ts <workouts.csv>');
  process.exit(2);
}
const csv = readFileSync(path, 'utf8');
const ctx = makeTestCtx(new Date());

const t0 = performance.now();
const first = importHevyCsv(ctx, csv);
const ms = Math.round(performance.now() - t0);
const second = importHevyCsv(ctx, csv);

console.log(`run 1: imported ${first.imported}, skipped ${first.skipped}, failed ${first.failed.length}, exercises ${first.newExercises}, routines ${first.routines.length} (${ms} ms)`);
for (const f of first.failed) console.log(`  failed: ${f.reason}`);
console.log(`run 2: imported ${second.imported}, skipped ${second.skipped}, failed ${second.failed.length}, exercises ${second.newExercises}, routines ${second.routines.length}`);
console.log(`journal: ${listWorkouts(ctx, { limit: 10_000 }).length} workouts, ${listRoutines(ctx).length} routines`);

const ok = first.failed.length === 0 && second.imported === 0 && second.skipped === first.imported;
console.log(ok ? 'AC1 PASS' : 'AC1 FAIL');
process.exit(ok ? 0 : 1);
