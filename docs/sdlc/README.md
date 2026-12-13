# How Repline is built

Repline follows Anthropic's [AI-native SDLC playbook](https://claude.com/resources/articles/the-ai-native-sdlc-playbook). It's a solo project, so the playbook's team roles (product owner, tech lead, code owner, release manager) are all one person: the owner.

## The loop

Each stage ends with a file committed to git, and the next stage starts from that file.

```
intent.md ─▶ spec.md ─▶ plan.md ─▶ code + tests ─▶ PR + review ─▶ release ─▶ (findings become a new intent.md)
  Plan        Design      Build        Test           Deploy        Maintain
```

| Stage | Artifact | Written by | Gate (owner) |
|---|---|---|---|
| Plan | `changes/NNNN-*/intent.md` | Claude drafts from the interview | Owner accepts it (Status: Accepted) |
| Design | `changes/NNNN-*/spec.md` | Claude, from the accepted intent | Owner signs off |
| Build | `changes/NNNN-*/plan.md` | Claude in plan mode | Owner approves before any code |
| Build | code, `CLAUDE.md` | Claude | none (the next stage checks it) |
| Test | tests, one-command check output | Claude, plus a verifier subagent | Checks must pass |
| Deploy | PR into `app`, `REVIEW.md` findings | Claude reviews, owner merges | Owner approves (the author never approves its own work) |
| Maintain | new `intent.md` from bugs and usage | Claude drafts | Owner triages |

## Folder layout

```
changes/
  0001-v0.1-core-journal/
    intent.md   why and what (problem, outcome, constraints, open questions)
    spec.md     exact behaviour, data model, screens, acceptance criteria
    plan.md     files that change, order of work, risks, proof
app/            the Expo app (from Build stage onward)
CLAUDE.md       commands, conventions, things Claude gets wrong (Build stage)
REVIEW.md       what PR review checks for (Deploy stage)
```

There is one folder per change rather than the playbook's single `intent/` folder. That keeps a change's intent, spec and plan together, and git history links them.

## Plays we're adopting, and when

| Play | When | Notes for a solo project |
|---|---|---|
| 1 Intent | now | |
| 2 Spec | after intent is accepted | |
| 3 Plan mode → plan.md | before each change's code | If code drifts from plan.md, update plan.md in the same commit |
| 4 CLAUDE.md | first Build | Under a page. Add a rule whenever Claude makes the same mistake twice |
| 6 Hooks (build guardrails) | first Build | Typecheck and lint after edits. Block commits containing personal data (e.g. Hevy exports) and API keys |
| 7 Subagents | first Build | A `verifier` that runs the app on the phone and reports back without fixing anything |
| 8 Feedback loop | first Build | `npm run check` = typecheck + lint + unit tests. Bug fixes start with a failing test |
| 10 AI PR review | first PR | `REVIEW.md` passes: bugs, security/privacy, conformance to spec and plan |
| 11 Approval hooks | first release | Block release/publish commands unless the owner approves |
| 5 Skills, 9 Evals, 12 CI/CD, 13–15 Maintain | later | Add when there's something to codify or measure |

## What we measure

- Time from intent to accepted spec, and from plan to merged PR.
- Whether the first implementation pass gets merged, and how many rework rounds it takes.
- Whether the merged diff still matches plan.md.
- The product goal: the owner uses Repline daily for 4 weeks instead of Hevy and ChatGPT.
