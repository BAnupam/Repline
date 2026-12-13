# Intent 0003: save any past workout as a routine

**Status:** Accepted (owner, 2026-12-13)
**Change number:** 0002 is reserved for sync (spec 0001 §2), so this is 0003.

## Problem
The v0.1 Hevy import makes a routine only from a workout title that appears 2 or more times. The owner's export has 14 titles done only once, and some of those should be routines. Repline offers **Save as routine** only on the summary right after finishing a workout, so there's no way to turn a past workout (including an imported Hevy one) into a routine.

The owner considered making every title a routine and rejected it: one-off workouts shouldn't all become routines. The owner should choose.

## Outcome
From any completed workout in history, the owner can save it as a routine in one tap. The routine has that workout's exercises and sets as its planned sets.

## Constraints
- The Hevy import rule stays as it is (2 or more workouts with the same title).
- No duplicate routines by accident: if a routine with the same name exists, the owner chooses what happens.
- Tracking only, same calm tone as the rest of the app.

## Later (not this change)
- **Splits:** group several routines into one split (for example Push / Pull / Legs). It needs its own intent: what a split is, how it's shown on Train, and whether it suggests the next routine.
