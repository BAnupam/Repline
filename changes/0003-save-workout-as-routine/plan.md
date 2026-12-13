# Plan 0003: save any past workout as a routine

**Status:** Draft (awaiting owner approval). **Branch:** `change/0003-save-workout-as-routine` from `app`.

## Files
| File | Change |
|---|---|
| `app/src/domain/workout.ts` | `routineFromWorkout(exercises)`: pure builder. Keeps exercises with ≥ 1 completed set, in order, and maps completed sets to planned sets |
| `app/src/domain/workout.test.ts` | Tests first for the builder: order kept, uncompleted sets and empty exercises dropped, cardio and warm-up sets kept with their values |
| `app/src/data/repos/workouts.ts` | `activeRoutineByName(ctx, name)`: the existing, not-deleted routine with that name, if any. Replace reuses `saveRoutine(ctx, id, …)` |
| `app/src/data/data.test.ts` | Imported Hevy workout → saved routine with the right exercises and sets; Replace keeps the id and swaps the sets; Save as new adds a second routine |
| `app/src/app/history/[id].tsx` | **Save as routine** button with the same-name prompt (Replace / Save as new / Cancel) and a confirmation line |
| `app/src/app/workout/[id].tsx` | The finish summary uses the same builder (no behaviour change) |
| `changes/0001-v0.1-core-journal/spec.md` | §3.2 Workout detail points to spec 0003 |
| `app/app.json` | versionName 0.1.1, versionCode 4 |

## Order
1. Builder tests (fail) → builder. 2. Repository tests (fail) → repository. 3. History screen. 4. `npm run check`, `verify-hevy.ts` (AC17). 5. Release build; on the Pixel, save a one-off Hevy workout as a routine, start it, and check Replace / Save as new. 6. PR into `app`. 7. v0.1.1 release on owner approval.

## Risks
- **Replace changes a routine the owner built by hand.** The prompt names the routine and offers Cancel.
- **Very long Hevy workouts** make long routines. They can be edited in the routine editor afterwards.
