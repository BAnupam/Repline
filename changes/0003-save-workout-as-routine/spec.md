# Spec 0003: save any past workout as a routine

**Status:** Draft (awaiting owner sign-off)
**Implements:** `intent.md` (0003). **Adds to:** spec 0001 §3.2 (Workout detail). Spec 0001 §3.4 (Hevy import) is unchanged.

## Behaviour
- **Workout detail (history)** gets a **Save as routine** button, for completed workouts from the app or imported from Hevy.
- The new routine (`source = app`):
  - **Name:** the workout's title.
  - **Exercises:** the workout's exercises, in order, that have at least one completed set.
  - **Planned sets:** the completed sets (set type, weight, reps, distance, duration).
- **Same name already exists** (a routine not deleted, any source): ask "A routine called ‹name› already exists."
  - **Replace it:** its exercises and planned sets become this workout's. The name and id stay, so workouts already linked to it stay linked.
  - **Save as new:** another routine with the same name.
  - **Cancel.**
- After saving, a short confirmation ("Saved as a routine." / "Routine updated.") and the button stays available.
- A workout with no completed sets can't be saved (the button isn't shown).
- Starting the new routine behaves like any routine: planned sets are filled with last time's values (spec 0001 §3.2).

## Acceptance criteria
| # | Criterion | Proof |
|---|---|---|
| AC15 | A completed workout (including one imported from Hevy) can be saved as a routine from history. The routine has its exercises in order and its completed sets as planned sets | Unit test (pure builder) + on device |
| AC16 | When a routine with the same name exists, Replace updates that routine in place and Save as new adds a second one | Unit test (repository) + on device |
| AC17 | The Hevy import rule is unchanged: AC1 still gives 80 imported / 0 failed, then 0 / 80 skipped | `verify-hevy.ts` |
