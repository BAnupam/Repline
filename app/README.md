# Repline app

Phone-first, offline training and food journal (Expo SDK 58 / React Native 0.88). Product docs live in `../changes/` and the working rules in `../CLAUDE.md`.

## Develop
```sh
npm ci
npm run check          # typecheck + lint + unit tests
npx expo start         # Metro for the dev build on the phone
```

### Android builds on Windows
React Native's native (CMake) builds exceed Windows' 260-character path limit when the project sits in a deep folder. Build the dev APK from a short-path mirror and keep running Metro here:
```powershell
powershell -File scripts/android-mirror.ps1
cd D:\rl\app; npm ci; $env:REPLINE_CXX_STAGING='D:/c'; npx expo run:android --no-bundler
```
Rebuild the mirror only when native dependencies or `app.json` change.

## Proofs
- `npx tsx scripts/verify-hevy.ts <path-to-hevy-workouts.csv>`: AC1 import check (never commit the CSV).
- `node scripts/build-exercise-library.mjs <free-exercise-db dist/exercises.json>`: regenerates `assets/exercises.json`.
