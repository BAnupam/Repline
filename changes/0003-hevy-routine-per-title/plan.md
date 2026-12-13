# Plan 0003: one routine per Hevy workout title

**Status:** Draft (awaiting owner approval). **Branch:** `change/0003-hevy-routine-per-title` from `app`.

## Files
| File | Change |
|---|---|
| `app/src/domain/hevy/plan-import.ts` | Remove `MIN_WORKOUTS_FOR_ROUTINE`; plan a routine for every title not already a `hevy` routine |
| `app/src/domain/hevy/hevy.test.ts` | Tests first: the fixture's one-off title (`Leg day, "heavy"`) becomes a routine; the re-run still plans 0 routines; a journal that already has one routine gets only the missing one (AC15) |
| `app/src/data/repos/workouts.ts` | `hevyRoutineNames` also counts deleted `hevy` routines, so re-import doesn't bring them back (AC16) |
| `app/src/data/data.test.ts` | The import result lists both fixture routines; delete one, re-import, and it stays deleted (AC16) |
| `app/scripts/verify-hevy.ts` | Also print the routine count, for AC1 |
| `changes/0001-v0.1-core-journal/spec.md` | Point §3.4 Routines, AC2 and open-question 2 to spec 0003 |
| `app/app.json` | versionName 0.1.1, versionCode 4 |

The test expectations change because the spec changes (AC2 amended), not to make code pass: the new tests fail first against the current code.

## Order
1. Tests (fail) → 2. planner change (pass) → 3. `npm run check` → 4. `verify-hevy.ts` on the owner's export (expect 80/0 with 28 routines, then 0/80 with 0) → 5. release build, owner re-imports on the Pixel and sees 28 routines → 6. PR into `app` → 7. v0.1.1 release, on owner approval.

## Risks
- **Routine list grows from 14 to 28.** That's the requested outcome. Routines can be deleted in the routine editor.
- **Renaming a Hevy routine** and re-importing creates the original name again. The CSV has no stable routine ID to match on, so this is accepted.
