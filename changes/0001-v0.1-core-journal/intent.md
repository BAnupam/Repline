# Intent 0001: Repline v0.1, core journal on Android

**Author:** Claude (drafted from the discovery interview, 2026-12-13) · **Owner:** repo owner · **Status:** Draft, awaiting owner review

## Problem

The owner tracks training in **Hevy** (80 workouts and 1,355 sets between April and December 2026). For food, they describe meals in **ChatGPT** chats to get calorie and macro estimates. Workouts and food live in two unconnected places, and neither reflects the habits-and-recovery approach in the owner's design prototype (`main` branch). Calorie estimates stay in chat history, so they're never totalled against a daily target.

## Proposed outcome

An Android app the owner can install on their own phone and use **every day from v0.1**, replacing both tools:

1. **Train:** run a workout set by set (weight, reps, optional RPE, set type such as warm-up or failure), with a rest timer, "last time" values and workout history. Cardio entries record distance and duration.
2. **Hevy import:** bring in the full Hevy CSV export, so history and "last time" values carry over from day one.
3. **Fuel:** log a meal from a **photo and/or text description**. An AI model estimates foods, portions, calories and macros. The owner reviews and edits the estimate, then saves it. Manual entry always works, with or without AI.
4. **Today:** the day's training, food against targets, and a recovery check-in (sleep, water, energy).
5. **Health Connect:** finished workouts and meals are written to Android Health Connect.
6. **Your data:** everything is stored on the phone and works offline. It can be exported as JSON.

**Success:** the owner uses Repline daily for 4 weeks and stops opening Hevy and ChatGPT for tracking.

## Affected users and systems

- **Users:** the owner first, then a few friends in the same region. Single-user app: no accounts are shared and no social features.
- **Systems:**
  - Android phone (dev device runs Android 13)
  - Android Health Connect (write only)
  - The user's chosen AI provider, called directly from the phone with the user's own key
  - Hevy, only through its CSV export file
- **Repo:** new `app` branch of this repo. `main` keeps the UI prototype, which is the design reference.

## Constraints

- **Tracking only.** No medical, nutrition or training advice, and no health judgements. AI estimates and logs; it doesn't recommend. Targets are typed in by the user, not calculated by the app.
- **No running costs for the owner.** No paid backend. AI is optional, and each user brings their own API key.
- **Offline first.** Logging must work in a gym with no signal. AI estimation runs once the phone is back online.
- **Open source** on GitHub, so personal data (Hevy exports, keys, photos) must never be committed.
- **Phone first, Android first.** iOS should stay possible (one codebase) but isn't tested.
- **Google sign-in only**, and not needed in v0.1, because data stays on the device (see open question 2).
- **Design** follows the prototype's look and tone. The prototype's AI-generated art can be reused and extended.

## Out of scope for v0.1 (planned later)

- Google sign-in and Google Drive backup (v0.2)
- Plain-language logging, e.g. "3×8 bench at 60" (v0.2)
- Roster of characters and quests (v0.2 or v0.3, as a cheap version first)
- Reading data from Health Connect, Fitbit, Apple Health
- AI coach chat, plan generation, reminders, social features, Google Sheets, web app

## Open questions

1. **AI key.** A ChatGPT subscription doesn't include an API key. Meal estimation needs one of these:
   - (a) a free Gemini key from Google AI Studio, which has free usage limits
   - (b) OpenAI API billing, prepaid credit of about $5
   - (c) Claude API billing

   Which one? The app will support all three, but we'll test against yours.
2. **Same-day use vs. the full process.** Each stage has an approval step. To use v0.1 today, the owner reviews the intent, spec and plan quickly in a row. Otherwise v0.1 lands tomorrow. Which do you prefer?
3. **Workout screen style.** Should it be the prototype's guided one-set-at-a-time screen, or a Hevy-style table showing all sets of each exercise at once, which the owner already knows? Or guided by default with a table view available?
4. **Routines.** The Hevy titles show a weekly split (e.g. "MON — Upper A | Chest & Back"). Should v0.1 create reusable routines from the imported history ("start Upper A again"), or only "repeat a past workout"?
5. **Region and food.** Which country or cuisine should the AI prompts and examples expect (e.g. Indian home cooking such as roti, dal, rice), and what units: kg, grams, metric?
6. **Daily targets.** Do you have your own calorie and protein targets to type in, or should targets be optional so the Today screen just shows totals?
7. **Meal photos.** Should they be kept on the phone with the meal entry, or deleted after estimation to save space?
