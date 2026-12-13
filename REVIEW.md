# PR review guide (playbook play 10)

The AI review runs these passes on every PR into `app`. Findings are advice. The owner approves and merges; the author of a change never approves it.

## Pass 1: bugs and logic (Important)
- Wrong local date, or UTC used for a day boundary.
- Lost writes: a set or meal not saved before navigating away. Multi-row writes outside a transaction.
- Unit mix-ups (kg/lb, m/km, s/min).
- Wrong totals: meal totals differing from the sum of items, or volume counting sets that weren't done.
- Unhandled promise rejections. Errors swallowed without telling the user.
- Retry or queue rules that differ from spec §3.5.

## Pass 2: privacy and security (Important)
- API keys outside `expo-secure-store`, or keys, request bodies or responses being logged.
- Data sent anywhere except the chosen AI provider and the exercise image host.
- Anything personal added to the repo: CSVs, photos, `.env`, keystores.
- AI prompt text that gives advice or health judgements (the intent says tracking only).

## Pass 3: conformance (Important)
- Behaviour differs from `changes/NNNN-*/spec.md`, or the diff differs from `plan.md` without plan.md being updated.
- Layer rules from CLAUDE.md broken (SQL outside `data/`, React in `domain/`).
- An acceptance criterion claimed without its proof (test name, command output or screenshot).
- A dependency that isn't the latest stable version, with no note in CLAUDE.md.

## Nits (at most 5 per review)
Naming, small simplifications, copy tone. Skip formatting the linter already enforces, and skip generated files (`app/src/data/migrations/**`, `app/android`, `app/ios`).
