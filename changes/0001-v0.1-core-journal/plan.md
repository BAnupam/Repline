# Plan 0001: Repline v0.1, core journal on Android

**Status:** Approved by owner, 2026-12-13 · **Implements:** `changes/0001-v0.1-core-journal/spec.md` (signed off) · **Intent:** `intent.md` (accepted)
**Once approved, this file is committed as** `changes/0001-v0.1-core-journal/plan.md`. If the code departs from it, this file is updated in the same commit.

## Context
The owner tracks workouts in Hevy and estimates calories by pasting meals into ChatGPT. v0.1 replaces both with one Android app: offline, stored on the phone, with an AI meal estimate using the owner's own Gemini key, Hevy history import, and Health Connect writes. This is the Build stage of the AI-native SDLC (playbook plays 3, 4, 6, 7 and 8). The spec defines the behaviour; this plan names the files, order of work, risks and proof.

**Facts found while planning:**
- **Stack:** Expo SDK 58 / React Native 0.88 / expo-router 58, already scaffolded (uncommitted) in `app/`.
- **Dev phone:** Android 13 GSI with **no Google Play services**. It's for development only. Health Connect is checked on the owner's daily phone.
- **This PC:** no Android SDK yet. Local SDK install approved. JDK 17 and adb are present.
- **Dependency policy (owner, 2026-12-13): every tool and library on its latest stable version.** Checked against npm today:
  - expo 58.1.3 (latest)
  - jest 30.5.2
  - drizzle-orm 0.45.4
  - @anthropic-ai/sdk 1.20.0
  - npm 12.2.3 (upgrade from 11.20)
  - Android SDK platform 37 (latest)

  **Two documented exceptions, both forced by the newest stable Expo:**
  1. **React Native stays on 0.88.** RN 0.89 is published, but no stable Expo SDK supports it yet. Using it would mean leaving Expo, which is a bigger debt. CLAUDE.md records it to revisit when Expo SDK 59 ships.
  2. **JDK stays on 17.** It's the version React Native and Gradle require on SDK 58.

  Because of this, **`react-native-health-connect` isn't used.** 6.0.0 needs RN 0.89, and 5.x is an old major marked unmaintained. Instead, Repline gets **its own small Expo native module (Kotlin)** on the latest stable `androidx.health.connect:connect-client`, so it carries no outdated dependency. (`expo-health-connect` is deprecated and isn't used either.)
- **No deprecated APIs:** not `manipulateAsync`, and not the legacy FileSystem functions.
- **Dependency check:** `npm run deps` = `npx expo install --check` + `npx expo-doctor` + `npm outdated`. It runs at step 0 and step 9, and the results go in the PR.
- **Gemini free tier:** may use the data sent to improve Google products. Settings shows this notice. Whether the owner enables billing is pending and doesn't block anything.

## Architecture (repo root = `app` branch)
```
CLAUDE.md, REVIEW.md, .claude/{settings.json, hooks/, agents/verifier.md}
changes/0001-v0.1-core-journal/{intent,spec,plan}.md
app/                         Expo project (Android package: dev.repline.app, name "Repline")
  src/app/                   routes only (expo-router): (tabs)/{index=Today,train,fuel,settings}, workout/[id], meal/[id], ...
  src/features/<area>/       screens' components + hooks (today, train, fuel, settings)
  src/domain/                PURE TypeScript, no React/Expo imports → unit-tested
      dates.ts  workout.ts (last-time, routine start, volume)  nutrition.ts (totals, scaling)
      hevy/parse.ts + hevy/plan-import.ts   ai/schema.ts + ai/validate.ts   ai/retry-policy.ts
  src/data/                  Drizzle schema, generated migrations, repositories (all SQL lives here)
  src/services/              ai/{gemini,openai,anthropic}.ts behind ai/provider.ts · healthconnect.ts · export.ts · secrets.ts · images.ts
  src/ui/                    theme tokens (from refinement.css), primitives (Card, Button, NumberField, ProgressRing…)
  assets/exercises.json      free-exercise-db metadata (public domain), image paths only
  scripts/verify-hevy.ts     runs the real import on a CSV path passed as an argument (owner's file, never committed)
```

**Layers:** routes → features → (domain + data + services). Domain is pure. Data is the only code that touches SQLite. Services are the only code that touches the network or OS APIs.

**Key choices:**
- **Drizzle ORM on expo-sqlite.**
  - The schema as code gives typed queries and generated migrations.
  - The same schema can run on `better-sqlite3` in Jest to test repositories.
  - It can be reused by the 0002 sync backend.
  - Reactive screens use Drizzle's live queries.
  - Fallback if it doesn't work with SDK 58: hand-written SQL repositories plus `PRAGMA user_version` migrations, with the same repository interfaces.
- **AI provider adapter:**
  - Interface: `estimateMeal({text?, imageBase64?, mealType, currentItems?}) → MealEstimate | ProviderError`.
  - **Gemini** (default model `gemini-3.5-flash-lite`) and **OpenAI** (`gpt-6-luna`): thin `fetch` clients with JSON-schema output.
  - **Claude:** the official `@anthropic-ai/sdk`, model `claude-opus-5-5` by default (the owner can change the model in Settings), structured output with `output_config.format`, and server-side `fallbacks: "default"` on refusals.
  - Every response goes through the same validator in `domain/ai/validate.ts`. API keys live in `expo-secure-store` and are never logged.
- **Images:** `useImageManipulator`/`renderAsync` → `saveAsync({format: JPEG, base64})` produces the 1024 px copy for the AI call and a 256 px thumbnail saved under `Paths.document/meal-thumbs/`.
- **Files:**
  - Hevy CSV: `DocumentPicker.getDocumentAsync({copyToCacheDirectory:true})` → `new File(uri).text()`.
  - Export: `new File(Paths.cache, 'repline-export.json')` → `Sharing.shareAsync`.
- **Rest chime:** `expo-audio` `useAudioPlayer` with a short bundled wav.
- **Navigation:** NativeTabs/Tabs as in the template's `app-tabs.tsx`. The active workout is a full-screen modal route, and a "workout in progress" bar sits in the tabs layout.

## Order of work (one commit or more per step, on branch `change/0001-v0.1`)

0. **Tooling and guardrails** (plays 4, 6, 7, 8)
   - Upgrade npm to the latest version (12.x).
   - Install the latest Android cmdline-tools, platform 37, the latest build-tools and platform-tools under `%LOCALAPPDATA%\Android\Sdk`, and set `ANDROID_HOME`. Prove it by running `npx expo run:android` with the template on the dev phone.
   - Bring every scaffolded package to its latest SDK-compatible version (`npx expo install --fix`). Add new packages only through `npx expo install <pkg>`, or `@latest` for packages outside Expo.
   - Root `.gitignore`: `*.csv`, `.env*`, `*.keystore`, `app/android`, `app/ios`, build output.
   - `CLAUDE.md` (commands, layer rules, things Claude gets wrong) and `REVIEW.md` (passes: bugs, privacy/security, conformance to spec and plan; ≤ 5 nits).
   - `.claude/settings.json` hooks:
     - PreToolUse on Bash `git commit|git add`: the staged files are scanned and the commit blocked if there's a `.csv`, an image outside `assets/`, or a key-shaped string (`AIza…`, `sk-…`, `sk-ant-…`).
     - PostToolUse on Edit/Write of `app/src/**/*.ts(x)`: `eslint` on that file.
   - `.claude/agents/verifier.md`: tools Bash and Read. It runs the app on the phone over adb, checks it against the acceptance-criteria checklist, and reports what it ran and saw. It never fixes anything.
   - `npm run check` = `tsc --noEmit` + `expo lint` + `jest`. Jest 30 with the `jest-expo` preset.
1. **Foundation:**
   - `npm run reset-project`.
   - `app.json`: name, package, icon from the prototype favicon, no web `server` output.
   - Theme tokens (light/dark plus 5 accents) and UI primitives.
   - The 4 tabs with empty screens.
2. **Data layer:**
   - Drizzle schema exactly as spec §2, including `created_at`/`updated_at`/`deleted_at` and `device_id`.
   - The first migration.
   - Repositories: workouts, routines, exercises, meals, recovery, settings, ai_jobs. Soft delete everywhere.
   - Load the exercise library on first launch.
   - Tests: schema test (AC14) and repository tests on better-sqlite3.
3. **Domain logic with tests first** (play 8):
   - dates (AC9, including the 23:50 case)
   - last-time and routine start (AC2)
   - volume and totals
   - the Hevy parser and import planner (AC1 rules, using a synthetic fixture CSV in `__fixtures__`)
   - AI response validation (AC7)
   - the retry policy (AC13)
   - the export shape with no key (AC10)
4. **Train:**
   - routines list and editor, start empty workout, history and detail
   - active workout: guided view and table view with the toggle remembered
   - count-up rest timer worked out from `completed_at`, and the chime
   - add exercise from library or custom, finish with summary, discard
   - resume after the app is killed (AC3, AC4)
5. **Hevy import:**
   - Settings → pick a CSV → report screen.
   - `scripts/verify-hevy.ts` runs the real import against the owner's `D:\…\Repline\workouts.csv` into a temporary database. Expect 80 imported and 0 failed, then 0 imported and 80 skipped on the second run (AC1).
6. **Fuel and AI:**
   - day view, log a meal (photo and/or text), usuals, review screen with editing, scaling and the Adjust box, manual entry
   - the provider adapter (Gemini first), the `ai_job` queue with backoff, the failed-estimate actions and the "Needs attention" strip (AC5–AC7, AC13)
   - AI settings: provider, key, model, Test key, and the Gemini free-tier data notice
7. **Today and Settings:**
   - date navigation, the training, nutrition and recovery cards, recovery check-in, recent activity
   - targets, appearance, workout options, export, About with credits (AC9, AC10)
8. **Health Connect, through our own module:**
   - `npx create-expo-module --local repline-health` creates `app/modules/repline-health/`: Kotlin on the latest `androidx.health.connect:connect-client`.
   - It exposes `getStatus`, `requestWritePermissions`, `upsertExerciseSession`, `upsertNutrition` (using `clientRecordId` = the Repline row id, so updates are idempotent) and `deleteByClientIds`.
   - A config plugin in the module adds the WRITE_EXERCISE and WRITE_NUTRITION permissions and the permission-rationale activity and alias. minSdk 26 via `expo-build-properties`.
   - TypeScript wrapper `services/healthconnect.ts`, retried on next launch (AC8).
   - Tested on the owner's daily phone with Play services. On the dev phone it should show "Health Connect not available".
9. **Verify and ship (Deploy stage):**
   - `npm run check` passes (AC11), the verifier subagent runs, and `git ls-files` shows no forbidden files (AC12).
   - Install a release APK on the daily phone, AI review against `REVIEW.md`, and the owner merges the PR into `app`.

**Run in one session, in order:** every step after step 1 touches the shared schema and navigation, so the steps aren't independent enough for parallel sessions.

## Risks
| Risk | Mitigation |
|---|---|
| The riskiest step: our own Health Connect module is native Kotlin and can't be tested on the dev phone (no Play services) | Done last and behind a toggle, so the app works without it. If it isn't working on the daily phone by the end of the day, v0.1 ships without HC and it becomes follow-up 0001.1. The owner is told before the PR |
| A dependency's newest major doesn't fit the stack | Not pinned silently: the exception and the reason are recorded in CLAUDE.md, as with RN 0.89 / JDK 17. Re-checked whenever `npm run deps` runs |
| Drizzle doesn't work with expo-sqlite 58 | Decided in step 2 within an hour. Fall back to hand-written SQL repositories behind the same interfaces |
| The Anthropic SDK doesn't run in the RN runtime | Gemini is the primary provider, so v0.1 isn't blocked. Raise it with the owner before writing any workaround |
| Android SDK download is slow or large (~2–3 GB) | Started first, in the background, while the guardrails are written |
| Wrong day for entries near midnight or across time zones | Unit-tested domain `dates.ts`. Local dates are stored explicitly |
| Personal data leaks into the public repo | `.gitignore`, the commit hook, the AC12 check, and the verify script takes the CSV path as an argument |
| Same-day delivery squeezes quality | The order follows priority (Train → Import → Fuel → Today). If time runs out, steps 7–8 move to a follow-up and the owner is told before the PR |

## Proof (verification)
- **AC11:** `npm run check` output pasted in the PR (typecheck, lint and Jest green). Bug fixes start with a failing test, and the test is never edited to pass.
- **AC1:** `npx tsx scripts/verify-hevy.ts "D:\ANUPAM\PROJECTS\Repline\workouts.csv"` output (80/0, then 0/80 skipped), plus the same on the device.
- **AC2, AC7, AC9, AC10, AC13, AC14:** named Jest tests.
- **AC3–AC6:** the verifier subagent drives the dev phone over adb (screenshots, logcat) through the checklist: log a 6-exercise workout including warm-ups and cardio in both views; kill the app and resume; rest timer and chime; meal with photo and "2 roti, dal, aloo sabzi" on the owner's Gemini key; airplane mode → pending → reconnect → review.
- **AC8:** the owner checks Health Connect on the daily phone, using a short script in the PR.
- **AC12:** `git ls-files | grep -Ei '\.csv$|keystore|\.env'` returns nothing, and the hook blocked a test commit.
- **Measured** (sdlc README): plan approval → merged PR time; whether the first pass merged; whether the diff still matches this plan.

## Changes made during Build (kept in step with the code)
| # | Change | Why |
|---|---|---|
| B1 | Android builds run from a short-path mirror (`D:\rl\app`); Metro still serves JS from the repo | React Native's CMake builds exceed Windows' 260-character path limit under `D:\ANUPAM\PROJECTS\Repline\opengym-prototype`. Enabling long paths is a system setting needing admin rights, so it was not changed. A `subst` drive alias failed because Node resolves it back to the real path |
| B2 | Removed unused template packages: react-native-gesture-handler, react-native-reanimated, react-native-worklets, react-native-web, react-dom, @expo/ui, expo-glass-effect, expo-device | All optional for expo-router and unused by Repline. Fewer native libraries means less to keep current, and gesture-handler's code generation also hit the path limit. expo-router still installs gesture-handler, reanimated and worklets as its own dependencies, so `package.json` `expo.autolinking.exclude` keeps them out of the native build (only expo-router's unused JS stack and drawer load them) |
| B3 | Screens read data through a small store (`data/store.tsx`: synchronous repository reads plus a revision counter) instead of Drizzle's `useLiveQuery` | Repositories return composed objects (a workout with its exercises and sets), which `useLiveQuery` can't observe. Every write goes through `useMutate()`, which refreshes the reads |
| B4 | `eslint-import-resolver-typescript` added as a top-level dev dependency | npm 12 nests it inside eslint-config-expo, so eslint-plugin-import fell back to loading the TypeScript compiler as a resolver and crashed |
| B5 | Imported Hevy sets use the workout's `start_time` as `completed_at` (spec §3.4) | First draft used the end time. Corrected to match the spec |
| B6 | Offline estimate attempts are re-checked every 30 s (not "now") | Avoids a tight retry loop when the phone reports a network that can't reach the provider. The attempt count is still not used up |
| B7 | Metro resolves `@anthropic-ai/sdk` to its CommonJS build (`metro.config.js`) | The SDK's ESM build has circular re-exports that crash under Metro at start-up; the CommonJS build loads them lazily. This was the plan's "Anthropic SDK in the RN runtime" risk, fixed without a workaround client |
| B8 | Short CMake staging folder via `plugins/with-cxx-staging.js` when `REPLINE_CXX_STAGING` is set | Even with the mirror, react-native-safe-area-context's code generation reached 268 characters. Building the CMake output in `D:/c` keeps it near 247 |
| B9 | MIT licence, generated open-source notices (About → Open-source licences) and release signing from a keystore outside the repo | Distributing an APK requires the bundled libraries' licence texts; the owner chose MIT for Repline. Updates only install over the same signing key, and an uninstall deletes the on-phone journal, so the release key must exist before the first APK is shared |
| B10 | Mirror sync is `scripts/android-mirror.ps1`, which fails if the Health Connect module is missing | The first release (v0.1.0-rc.1) shipped without the module: robocopy's `/XD android` matched `modules/repline-health/android` too, so Health Connect showed "not supported" on the owner's phone |
| B11 | Health Connect permission: skip the request if already granted; on Android 14+ ask through Expo's permission service, below 14 through Expo's activity-result launcher. Errors show their real message. versionCode 3 | rc.2 launched the request with `startActivityForResult`. On Android 14+ the library's intent is a runtime-permission request (`REQUEST_PERMISSIONS`), which has no activity, so Android refused it (result -91) and the app said "not granted" even when Health Connect had already allowed Repline (seen on a Pixel 6a, Android 17) |
