# Repline

A phone-first, offline training and food journal. `main` holds the HTML design prototype, and this branch line (`app`) holds the real app in `app/`. Work follows the AI-native SDLC in `docs/sdlc/README.md`: **intent → spec → plan → code**. Don't write feature code without an approved `changes/NNNN-*/plan.md`. If code departs from the plan, update plan.md in the same commit.

## Commands (run from `app/`)
- `npm run check`: typecheck, lint and unit tests. Must pass before you say anything is done. Paste the output.
- `npm test -- <pattern>`: run some of the tests.
- `npm run deps`: SDK compatibility check, expo-doctor and outdated packages.
- Android dev build (Windows path limit, plan.md B1): `powershell -File scripts/android-mirror.ps1` (never a hand-written robocopy: `/XD android` also drops `modules/*/android`), then in `D:\rl\app`: `npm ci` and, with `REPLINE_CXX_STAGING=D:/c` set (plan.md B8), `npx expo run:android --no-bundler` (ANDROID_HOME = `%LOCALAPPDATA%\Android\Sdk`). Run Metro (`npx expo start`) from this repo's `app/`.
- `npx tsx scripts/verify-hevy.ts <csv>`: AC1 import proof against a Hevy export kept outside the repo.
- `node scripts/build-notices.mjs`: regenerate `src/generated/notices.json` (licences of everything shipped). Run before every release build, and commit the result.
- Release APK: signed with the key named in the user-level `~/.gradle/gradle.properties` (`REPLINE_STORE_FILE` and friends, see `plugins/with-release-signing.js`). Keystores and passwords never enter the repo. Publish APKs as GitHub Release assets, never as commits.
- `npx expo install <pkg>`: the only way to add an Expo or React Native package. Other packages: `npm i <pkg>@latest`.

## Architecture (`app/src`)
- `app/`: routes only (expo-router). No logic.
- `features/<area>/`: screens' components and hooks.
- `domain/`: **pure TypeScript**. No React, Expo or SQLite imports. All rules live here and are unit-tested.
- `data/`: Drizzle schema, migrations and repositories. **The only place SQL or SQLite is touched.**
- `services/`: network (AI providers), OS APIs (Health Connect, files, secure store, images).
- `ui/`: theme tokens and primitives. Colours only from `ui/theme.ts`.

## Conventions
- **Days are local dates.** Store `local_date` as `YYYY-MM-DD` built from local time parts (`domain/dates.ts`). Never use `toISOString().slice(0,10)`: that was the prototype's UTC bug.
- **Units:** kg, metres, seconds, kcal, grams. Convert only at the display edge.
- **Every user-data row** has `id` (UUID), `created_at`, `updated_at` and `deleted_at`. Deletes are soft (tombstones), because sync comes in change 0002.
- **AI is tracking-only.** Prompts and copy never give advice or judgements. AI output goes through `domain/ai/validate.ts` and always needs the user's review before it counts.
- **Never log or commit** API keys, Hevy CSVs, meal photos or personal data. A hook blocks it. Don't bypass the hook.
- **Tone** follows the prototype: calm and non-judgemental.

## Dependencies: latest stable, always
Use the newest stable version of everything. If the newest version can't be used, record why here:
- **React Native 0.88, not 0.89:** the latest stable Expo (SDK 58) bundles 0.88. Revisit when Expo SDK 59 is stable.
- **JDK 17:** required by React Native and Gradle on SDK 58.
- **React 19.3.0, not 19.3.1:** Expo SDK 58 pins React to match React Native 0.88's renderer.
- **TypeScript 6.0, not 7:** the latest typescript-eslint (8.75) supports TypeScript below 6.1 only. Revisit when it supports 7.
- **ESLint 9.39, not 10:** `eslint-config-expo` 58 bundles an `eslint-plugin-react` that crashes on ESLint 10. Revisit with the next eslint-config-expo.
- **Health Connect** uses our own module (`app/modules/repline-health`), not `react-native-health-connect`, whose latest major needs RN 0.89.

## Things Claude gets wrong here
- Expo APIs from memory. Expo changes every SDK. Read `https://docs.expo.dev/versions/v58.0.0/` or the installed `.d.ts` before using one.
  - Deprecated, never use: `manipulateAsync` (use `useImageManipulator`/`ImageManipulator.manipulate`), and the legacy `expo-file-system` functions (use `File`/`Directory`/`Paths`).
- Editing a test so it passes. Fix the code, not the test.
