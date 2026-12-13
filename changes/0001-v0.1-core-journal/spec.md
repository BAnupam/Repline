# Spec 0001: Repline v0.1, core journal on Android

**Author:** Claude · **Owner:** repo owner · **Status:** Signed off by owner, 2026-12-13 (with option A: v0.1 runs on the phone only, and the owner's own sync backend comes in change 0002)
**Implements:** [intent.md](./intent.md) (Accepted 2026-12-13) · **Design reference:** the prototype on `main` (`app.js`, `refinement.css`)

This spec covers **what** v0.1 does and how to tell it's done. **How** it gets built (files, libraries, order of work) belongs in `plan.md`.

---

## 1. App structure

Bottom tabs, matching the prototype's journey dock: **Today · Train · Fuel · Settings**. The prototype's Coach and Grow tabs are left out of v0.1.

An active workout opens full screen over the tabs. A small "Workout in progress" bar shows on every tab until the workout is finished or discarded.

The prototype's journal model is kept: everything is an entry on a **local date**, and the user can move between days on Today and Fuel.

## 2. Data model (on-device SQLite)

**Rules for every table:**
- IDs are UUIDs.
- Timestamps are ISO-8601 with the UTC offset.
- `local_date` is `YYYY-MM-DD` in the phone's time zone at the moment of logging. Never use UTC dates for days; that was a prototype bug.
- Weights are stored in **kg**, distance in **metres**, duration in **seconds**, energy in **kcal**, macros in **grams**.
- Every write that changes more than one row runs in one transaction.
- **Ready for sync (review comment 1):** every user-data table also has `created_at`, `updated_at` and `deleted_at`.
  - Deleting an entry sets `deleted_at` (a tombstone) instead of removing the row, so a future sync can send deletions too.
  - The app generates one `device_id` on first launch and stores it.
  - These columns and the UUID ids are what a later sync backend needs. See §2.1.

| Table | Key fields |
|---|---|
| `exercise` | id, name, kind (`weight_reps` / `bodyweight_reps` / `duration` / `distance_duration`), equipment?, primary_muscle?, source (`library` / `custom` / `hevy`), library_ref?, image_paths? |
| `routine` | id, name, source (`app` / `hevy`), created_at, updated_at |
| `routine_exercise` | id, routine_id, position, exercise_id, rest_seconds? |
| `routine_set` | id, routine_exercise_id, position, set_type, weight_kg?, reps?, distance_m?, duration_s? |
| `workout` | id, routine_id?, title, local_date, started_at, ended_at?, status (`active` / `completed` / `discarded`), notes?, source (`app` / `hevy`), import_key? (unique), hc_record_id? |
| `workout_exercise` | id, workout_id, position, exercise_id, notes? |
| `workout_set` | id, workout_exercise_id, position, set_type (`normal` / `warmup` / `failure` / `drop`), weight_kg?, reps?, rpe? (1–10, steps of 0.5), distance_m?, duration_s?, completed_at? (null = planned, not done) |
| `meal` | id, local_date, meal_type (`breakfast` / `lunch` / `dinner` / `snack`), logged_at, description?, thumb_path?, status (`pending_estimate` / `estimated` / `manual`), kcal, protein_g, carbs_g, fat_g, ai_provider?, ai_model?, hc_record_id? |
| `meal_item` | id, meal_id, position, name, amount, unit, kcal, protein_g, carbs_g, fat_g, assumption? |
| `recovery` | local_date (primary key), sleep_h?, water_l?, energy? (1–5), notes? |
| `ai_job` | id, meal_id, status (`queued` / `running` / `failed` / `done`), attempts, last_error?, created_at |
| `setting` | key, value (JSON) |

- **Meal totals:** a meal's totals always equal the sum of its items, recalculated whenever items are saved.
- **Only one active workout** may exist at a time.
- **The API key is never stored in SQLite.** It lives in Android's encrypted secure storage.

### 2.1 Architecture: why the data lives on the phone first, and where the backend fits

- **The pattern is called local-first, or offline-first with sync.** It's the standard design for mobile apps that must work without signal. The database on the phone is what the screens read and write. A backend, when there is one, syncs with it in the background.
  - The alternative, where the backend is the only source of truth and the phone just displays it, can't meet the intent's "logging must work in a gym with no signal".
- **The tables are normalised relational design.** Workout → exercises → sets is split into separate tables rather than one blob per workout. That makes set-level questions cheap: "last time for this exercise", volume per exercise, and later personal records and progress charts.
  - The prototype stored each workout as one JSON document, and so does upstream openGym. That's simpler, but those queries then mean loading every workout.
- **What a backend adds:** a copy of your data off the phone (backup), several devices, the read-only web view you mentioned, and sharing between friends later. In this design, the backend is a **sync API plus a server database**, and the phone's database stays the working copy.
- **Decision (owner, option A):** v0.1 runs on the phone only. Change **0002** adds Repline's own sync backend: a TypeScript API, Google sign-in verified on the server, a server database and a sync protocol, with its own intent, spec and plan. Until then, JSON export is the backup. v0.1's data is ready for that sync: UUIDs, timestamps, tombstones and a device id.

## 3. Screens and behaviour

### 3.1 Today
- **Date header:** previous and next day, tap to pick a date. Today is the default. Future dates are disabled.
- **Training card:**
  - With an active workout: **Resume**.
  - Otherwise: **Start a routine**, which opens the routine picker on Train, plus that day's completed workouts.
- **Nutrition card:**
  - The day's kcal and protein / carbs / fat.
  - If targets are set: a progress ring for kcal and progress bars for macros, with "remaining" or "above target". The wording stays neutral (no "good" or "bad").
  - Without targets: totals only.
- **Recovery card:** sleep, water and energy, or "Not logged". **Check in** opens the form. There's one check-in per date, and editing replaces it.
- **Recent activity:** the latest 10 entries (workouts, meals, check-ins) across all dates. Tapping one opens its detail.

### 3.2 Train
- **Home:**
  - Routines list (name, number of exercises, last done date) with **Start**.
  - **Start empty workout.**
  - History list, newest first: title, date, duration, sets done, volume.
- **Routine editor:** create, rename, delete. Add, remove and reorder exercises. Planned sets per exercise. Default rest per exercise.
- **Starting a routine** creates a workout copying its exercises and planned sets. Each planned set is **filled with last time's values**: the most recent completed workout with that exercise, set at the same position. If there isn't one, the routine's planned values are used.
- **Guided view (default):**
  - One exercise and one set at a time, as in the prototype.
  - Fields follow the exercise kind: weight + reps (+ optional RPE), reps only, duration, or distance + duration.
  - Shows "Last time: 40 kg × 13".
  - **Log set** saves at once, marks the set done, copies its values into the next planned set, and starts the rest timer.
  - Other controls: previous/next exercise, exercise switcher ("Equipment busy?"), add set, change set type, edit or reopen a done set.
- **Table view:** a toggle in the workout header. Every exercise is listed with its sets as rows (type, previous, kg, reps, ✓), like Hevy. Ticking a row is the same as Log set. The choice is remembered.
- **Rest timer:**
  - Counts up from 0:00 after each logged set. There's no target time, as in the prototype.
  - An optional chime every 30 s (off by default).
  - Shown in both views. Dismissed by **Ready** or by logging the next set.
- **Add exercise:** search the library and your custom exercises, or create a custom one (name + kind).
- **Finish:**
  - The confirm screen shows done vs planned sets. Planned sets that weren't done are dropped. At least one set must be done.
  - The summary shows sets, exercises, total volume (Σ weight × reps of done sets) and duration.
  - **Save as routine / update routine** is offered.
- **Discard:** needs confirmation. Status becomes `discarded`, and the workout is hidden from history.
- **Persistence:** every logged set or edit is written to the database immediately. If the app is killed mid-workout, it reopens to the same workout and set, with the rest timer worked out from `completed_at`.
- **Workout detail (history):** each exercise and its sets. Title, notes and sets can be edited. Delete has 10 s undo. **Save as routine** is added by spec 0003.

### 3.3 Exercise library
- The bundled list is **free-exercise-db** (public domain, about 800 exercises): name, equipment, primary muscle, kind, and image paths.
- Exercise names and search work offline.
- Images load from the dataset's GitHub URL when the phone is online and are cached. Offline without a cache, the exercise shows text only.
- The dataset is credited in Settings → About.

### 3.4 Hevy import (Settings → Import from Hevy)
- The user picks a Hevy **workouts CSV**. Expected header:
  `title,start_time,end_time,description,exercise_title,superset_id,exercise_notes,set_index,set_type,weight_kg,reps,distance_km,duration_seconds,rpe`. A different header shows a clear error and imports nothing.
- **Grouping:** rows with the same (`title`, `start_time`) make one workout. Inside it, rows with the same `exercise_title` in a row make one workout exercise, in file order. Sets are ordered by `set_index`.
- **Dates:**
  - `start_time` and `end_time` look like `Dec 8, 2026, 4:56 PM` and are read in the phone's time zone. `local_date` comes from `start_time`.
  - A row that can't be parsed fails the import of **that workout only**, and it's listed in the report.
- **Field mapping:**
  - `set_type`: `normal`, `warmup` and `failure` keep their names; `dropset` becomes `drop`; anything else becomes `normal`.
  - Weight and reps are taken as they are.
  - `distance_km × 1000` becomes `distance_m`, and `duration_seconds` becomes `duration_s`.
  - `rpe` is kept if it's present.
  - `exercise_notes` and `description` go into notes.
  - All imported sets count as done: `completed_at` = the workout's `start_time`.
- **Exercises:**
  - An exercise is matched by exact name against existing `hevy` or `custom` exercises, or else created with `source = hevy` under Hevy's own name (e.g. "Incline Bench Press (Dumbbell)").
  - Kind is inferred from the data: distance and/or duration with no weight gives `distance_duration` or `duration`; reps with no weight gives `bodyweight_reps`; otherwise `weight_reps`.
- **Routines:** each title that appears on **2 or more** workouts becomes a routine (`source = hevy`). Its exercises and planned sets come from the **most recent** workout with that title. Titles that appear once don't become routines.
- **Safe to re-run:** `import_key` = `hevy:` + title + start_time. Workouts already imported are skipped, and routines that already exist (same name, source `hevy`) aren't duplicated.
- **Report:** workouts imported, skipped (duplicates), failed (with reasons), exercises created, routines created.
- **Imported workouts are not written to Health Connect**, because Hevy may already have done that and they'd be duplicated.
- Parsing happens entirely on the phone. The CSV is never uploaded anywhere.

### 3.5 Fuel
- **Day view:** the date header (shared with Today), the day's totals (and targets, if set), and meals grouped Breakfast / Lunch / Dinner / Snack with their kcal. Each meal row shows a thumbnail, name, kcal and P/C/F.
- **Log a meal:**
  - Meal type defaults by time of day (before 11:00 breakfast, 11:00–16:00 lunch, 16:00–18:00 snack, after 18:00 dinner) and can be changed.
  - Input: **take photo / choose photo** and/or a **description**. At least one is needed.
  - **Your usuals:** the last 10 distinct meals, one tap to load as a draft.
- **Estimate (with an AI key and a connection):**
  - A "Putting your meal together…" state, then the **review** screen:
    - editable items (name, amount, unit, kcal, P/C/F)
    - an "assumption" line per item (e.g. "Typical portion")
    - chips for ½ and 1.5× that scale everything
    - remove an item, or add one manually
    - live totals
    - a free-text "Adjust" box ("add 1 tsp ghee", "remove rice") that re-runs the estimate with the current items as context
  - **Log meal** saves it with status `estimated`.
- **No key, offline, or the AI call fails:**
  - The draft is saved straight away as `pending_estimate` with its description and thumbnail. It appears in the day view with a "Waiting for estimate" badge, and 0 kcal is counted until it's estimated.
  - The `ai_job` queue retries when the app is in the foreground and online: up to 3 attempts, then `failed`.
  - When an estimate arrives, the meal shows "Estimate ready, review", and the user opens the review screen to accept it. **Estimates are never accepted silently.**
- **Failed estimates and manual retry (review comment 2):**
  - **Automatic retries** back off between attempts: right away, then after 1 minute, then after 5 minutes.
    - A "free limit reached" (rate-limit) response doesn't use up an attempt. It waits for the provider's retry time, or 1 hour if none is given.
    - A rejected key, or a response that fails validation, fails at once with no automatic retry, because trying again won't help.
  - **Failed meal row:** a failed meal shows **"Estimate failed: \<reason\>"** with three actions:
    - **Retry**, which resets attempts and queues it again
    - **Fill in manually**
    - **Delete**
  - **"Needs attention" strip:** shown on Today and on Fuel's day view whenever retryable meals exist ("1 meal waiting for an estimate · Retry all").
  - **Retry window: meals logged within the last 24 hours.** This follows the owner's "current day only" rule, widened so a meal logged at 23:50 doesn't lose its retry at midnight.
    - Older failed meals keep "Fill in manually" and "Delete" only, and they stop appearing in the strip.
    - Their description and thumbnail stay, so they can still be filled in by hand.
- **Manual entry:** at any time, add a meal or items with name and macros by hand. Status `manual`.
- **Edit:** reopens the review screen. **Delete:** 10 s undo.
- **Photo handling:** the photo is resized to a longest side of ≤ 1024 px (JPEG) for the AI call. A ≤ 256 px thumbnail is stored with the meal. The original isn't kept.

### 3.6 AI meal-estimate contract
- **Providers:** Gemini (default), OpenAI, Anthropic, behind one adapter. Settings has a provider picker, an API key field (hidden after save), a model field with a per-provider default chosen at Build time, and **Test key**.
- **Sent per request (nothing else):** the system instruction, the user's description, the resized photo, the meal type, and for "Adjust" the current items. **No history, profile, targets or other personal data are sent.**
- **System instruction (summary; exact text lives in code and is reviewed in the PR):**
  - You estimate food quantities and nutrition for a tracking app.
  - Expect Indian home cooking (roti, dal, rice, sabzi, paneer, etc.) as well as general, restaurant and packaged food.
  - Use metric units. When unsure, state an assumption and use a typical portion.
  - Never give advice, health judgements or comments on whether a meal is good or bad.
  - Return JSON only.
- **Expected response (validated in code):**
  ```json
  { "items": [ { "name": "Roti (whole wheat)", "amount": 2, "unit": "piece",
                 "kcal": 240, "protein_g": 7, "carbs_g": 44, "fat_g": 4,
                 "assumption": "Medium roti, no ghee" } ],
    "confidence": "low|medium|high",
    "note": "optional short text, no advice" }
  ```
- **Validation:**
  - 1–30 items.
  - All numbers finite and ≥ 0.
  - kcal per item ≤ 5000.
  - Each item's kcal within ±35 % of 4·P + 4·C + 9·F. Out of range gives a warning badge on the item, not a rejection.
  - `name` is non-empty and ≤ 80 characters.

  An invalid response counts as a failed call: the user sees an error message, and manual entry stays available.
- **Calls:** 30 s timeout. HTTP errors are shown in plain language ("Key rejected", "Free limit reached, try later", "No connection").
- **Never logged:** the key, the request body and the response body.

### 3.7 Health Connect (Android)
- Settings has **Write to Health Connect**, off by default. Turning it on requests write permission for exercise sessions and nutrition. If Health Connect isn't installed (it's a separate app on Android 13), a message links to it in the Play Store.
- **Workout finished in the app:** writes one exercise session (strength training, or "other" if every exercise is distance or duration) with title and start/end. The record id is saved in `hc_record_id`. Editing the workout updates the record; deleting it deletes the record.
- **Meal saved as `estimated` or `manual`:** writes one nutrition record (energy, protein, carbs, fat, meal type, name, time = `logged_at`). Edits update it and deletes delete it. Pending meals aren't written.
- **Failures never block logging.** A failed write is retried the next time the app opens, and the error shows in Settings.

### 3.8 Settings
- **Targets (all optional):** kcal, protein, carbs, fat.
- **AI:** provider, key, model, Test key.
- **Health Connect** toggle and status.
- **Import from Hevy.**
- **Export journal:** all tables as one JSON file, through the Android share sheet. API keys are never included.
- **Appearance:** light / dark / system, and an accent colour (peach, sage, lavender, sky, rose, from the prototype).
- **Workout:** default view (guided or table), 30 s rest chime on/off.
- **About:** version, open-source licences, free-exercise-db credit, and a privacy note: data stays on the phone; meal text and photos are sent only to the AI provider you chose.

## 4. Look and feel
- **Tokens:**
  - Light: background `#f5f5f3`, panel `#ffffff`, text `#191919`, muted `#73736d`, border `#e7e7e2`.
  - Dark: background `#151515`, panel `#202020`, text `#f5f5f2`, border `#383836`.
  - Accent sets: peach `#ffb98b`, sage `#b9cfad`, lavender `#c9b9e5`, sky `#acd0e1`, rose `#e6b6c4`, each with the prototype's `-soft`, `-strong` and `-ink` variants.
- **Type:** the system sans-serif for UI. A serif italic for the emphasis words in headings ("A little effort. *A lasting change.*").
- **Tone:** the prototype's copy style: calm and non-judgemental. Rest and missed days are never described as failure.
- **Motion:** subtle, and turned off when the system's reduce-motion setting is on.
- **The prototype's character art isn't used in v0.1** (it belongs to the roster, v0.2+). App icon: the prototype's favicon mark on a peach background.

## 5. Non-functional requirements
- **Offline:** everything except AI estimation and exercise images works in airplane mode.
- **Data safety:**
  - No logged set or meal is lost when the app is killed or the phone restarts.
  - Deletes can be undone for 10 s. After that, the row stays in the database as a tombstone (`deleted_at` set) and is hidden everywhere.
- **Privacy:**
  - The only network traffic is to the chosen AI provider and to raw.githubusercontent.com for exercise images. No analytics, no crash reporting.
- **Performance on the dev phone:**
  - Logging a set updates the UI in under 100 ms.
  - The Hevy import of the owner's file (1,355 rows) takes under 10 s.
  - Cold start in under 3 s.
- **Accessibility:**
  - Touch targets ≥ 48 dp.
  - All controls labelled.
  - Works with system font scaling up to 130 %.
- **Repo hygiene:** `.gitignore` covers `*.csv`, `.env*`, keystores and build output. Personal data and keys are never committed (enforced by a hook in plan.md).

## 6. Acceptance criteria (checked in Stage 4)

| ID | Criterion | How it's checked |
|---|---|---|
| AC1 | The owner's Hevy CSV imports with 80 workouts imported, 0 failed. A second run imports 0 and skips 80 | Local script against the owner's file (not committed) + on device |
| AC2 | Routines are created for every Hevy title with ≥ 2 workouts. Starting one fills in last time's values | Unit test + on device |
| AC3 | A full workout (6 exercises, warm-ups, one cardio) can be logged in guided and table views. Killing the app mid-workout resumes it correctly | On device (verifier checklist) |
| AC4 | The rest timer counts up after each set. The chime plays every 30 s only when enabled | On device |
| AC5 | A meal photo + "2 roti, dal, aloo sabzi" with a Gemini key returns a reviewable estimate in under 30 s. Edits recalculate totals | On device with the owner's key |
| AC6 | In airplane mode a meal can be logged; it shows "Waiting for estimate", and estimates after reconnecting without being accepted automatically | On device |
| AC7 | An invalid AI response or a rejected key shows a clear message and keeps manual entry available | Unit tests with recorded responses |
| AC8 | With Health Connect on, a finished workout and a saved meal appear in Health Connect. Deleting them in Repline removes them there | On device |
| AC9 | Today shows correct day totals against optional targets. Moving between days shows the right entries. An entry logged at 23:50 stays on that local date | Unit test (date utils) + on device |
| AC10 | Export produces valid JSON containing all tables and no API key | Unit test |
| AC11 | `npm run check` (typecheck + lint + unit tests) passes | Command output |
| AC12 | The repo contains no CSV, key or photo | Hook + `git ls-files` check |
| AC13 | A failed estimate shows its reason and a working **Retry** for meals from the last 24 hours. Older failed meals offer only manual fill and delete. A rejected key doesn't retry automatically | Unit tests (queue rules) + on device |
| AC14 | Every user-data row has `created_at`, `updated_at` and `deleted_at`. Deleted entries are tombstoned, not removed | Unit test (schema) |

## 7. Decisions Claude made (owner may override)
1. **Hevy exercise names are kept as they are**, not mapped to library entries. Matching names to the library could merge the wrong exercises. Mapping can come later.
2. **A routine needs 2 or more workouts with the same title.** One-off workouts stay in history only.
3. **Imported Hevy workouts aren't written to Health Connect**, to avoid duplicates.
4. **AI estimates always need the user's review** before they count toward totals.
5. **Settings is its own tab** instead of the prototype's header account button, which is easier to reach one-handed.
6. **The exercise library is free-exercise-db** with still images loaded over the network and cached. Animated media is a later upgrade.

## 8. Out of scope (from intent)
Google sign-in and Drive backup, plain-language logging, roster and quests, reading from Health Connect, coach chat, reminders, iOS testing, social, web.
