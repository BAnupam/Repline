// Converts free-exercise-db (public domain, github.com/yuhonas/free-exercise-db) dist/exercises.json
// into Repline's compact library: node scripts/build-exercise-library.mjs <path-to-exercises.json>
import { readFileSync, writeFileSync } from 'node:fs';

const src = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const kindOf = (e) => {
  if (e.category === 'stretching') return 'duration';
  if (e.category === 'cardio') return /run|jog|cycl|bike|row|walk|elliptical|stair|treadmill/i.test(e.name) ? 'distance_duration' : 'duration';
  if (e.equipment === 'body only' || e.equipment === null) return /plank|hold|wall sit/i.test(e.name) ? 'duration' : 'bodyweight_reps';
  return 'weight_reps';
};
const out = src
  .map((e) => ({ ref: e.id, name: e.name, kind: kindOf(e), equipment: e.equipment ?? null, primaryMuscle: e.primaryMuscles?.[0] ?? null, images: e.images ?? [] }))
  .sort((a, b) => a.name.localeCompare(b.name));
writeFileSync(new URL('../assets/exercises.json', import.meta.url), JSON.stringify(out));
const kinds = out.reduce((m, e) => ((m[e.kind] = (m[e.kind] ?? 0) + 1), m), {});
console.log(out.length, kinds);
