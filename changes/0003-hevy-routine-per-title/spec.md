# Spec 0003: one routine per Hevy workout title

**Status:** Draft (awaiting owner sign-off)
**Implements:** `intent.md` (0003). **Amends:** spec 0001 §3.4 (Hevy import, Routines) and AC2.

## Behaviour (replaces the Routines bullet of spec 0001 §3.4)
- **Routines:** **every distinct workout title** in the file becomes a routine (`source = hevy`), even if it appears on only one workout. Its exercises and planned sets come from the **most recent** workout with that title.
- **A routine you deleted stays deleted.** Re-importing doesn't create a routine whose name matches a deleted `hevy` routine. (v0.1 brought it back.)
- Unchanged: titles match exactly (no trimming or case folding beyond what the parser already does); a routine is not created again if one with the same name and `source = hevy` already exists; the report lists the routines created.

## Re-importing after v0.1
Importing the same export again skips every workout (same `import_key`) and creates only the routines that are missing. For the owner's export: run 1 on v0.1 made 14 routines; importing again on this change adds the other 14, for 28.

## Acceptance criteria
| # | Criterion | Proof |
|---|---|---|
| AC2 (amended) | Every Hevy title becomes a routine, including titles with one workout. Starting one fills in last time's values | Unit tests + on device |
| AC15 | Re-importing an export already imported with v0.1 adds only the missing routines, with 0 workouts imported | Unit test + `verify-hevy.ts` |
| AC16 | After deleting a Hevy routine, re-importing the same file doesn't bring it back | Unit test |
| AC1 (re-checked) | Owner's export: run 1 = 80 imported, 0 failed, **28 routines**; run 2 = 0 imported, 80 skipped, 0 routines | `verify-hevy.ts` |

Spec 0001's open-question answer 2 ("a routine needs 2 or more workouts") is replaced by this spec.
