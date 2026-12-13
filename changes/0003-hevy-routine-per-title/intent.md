# Intent 0003: one routine per Hevy workout title

**Status:** Draft (awaiting owner)
**Change number:** 0002 is reserved for sync (spec 0001 §2), so this is 0003.

## Problem
The v0.1 Hevy import only makes a routine from a title that appears on 2 or more workouts (spec 0001 §3.4, AC2). In the owner's export that's 14 routines from 28 titles. The other 14 titles, done once, stay in history only, so the owner's Hevy routine list isn't reproduced. The owner reports that the automatic grouping doesn't work well for them.

## Outcome
After importing a Hevy export, Repline's routine list matches the workout titles in the export: **every title becomes a routine, including titles done once.**

## Constraints and facts
- Hevy's workout CSV has no routine ID and no routine folders. Its columns are title, times, description and per-set data, so **the title is the only grouping in the file**. Folders can't be reproduced from this file.
- Re-running an import stays safe: no duplicate workouts or routines, and routines the owner deleted aren't brought back.
- Someone who already imported with v0.1 gets the missing routines by importing the same file again. Workouts are skipped as duplicates, and only the missing routines are added.

## Out of scope
- Importing Hevy's routine folders or a routine export (Hevy's CSV doesn't contain them).
- Merging similar titles (for example "Push" and "Push day").
