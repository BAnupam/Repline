# Repline design system

Use this document as context for design and implementation agents. Read [tokens.json](tokens.json) before choosing values. Open the [interactive guide](index.html) to compare modes. In the prototype repository, edit source and run `npm run build`. Keep generated pages in sync.

## Product decisions

Repline is a daily fitness journal. Today answers three questions in order. Where am I in my overall progress? Who is active? What can I log now? A level belongs to the person. Personas have status, never individual levels. Personal goals and weekly focus stay independent.

- Today alone uses the full-height poster. Use `levelPanel(true)` from level.js. Start with the date and a tall, narrow, beveled numeral. Scroll shrinks the stage before revealing the journal. Avoid large posters on utility screens.
- Keep the six original 2D illustrations in front of 3D numerals. Use [the original sheet](original.png) unchanged. It has six equal 362 × 724 frames in order Sage, Atlas, Nova, Dash, Cleo, Luna. CSS background size is 600% by 100% and horizontal position is index × 20%. Never tint, stretch or regenerate the cast. Preserve the accessories. Without WebGL show static digits.
- Progress includes a 28-day heatmap and a roster. Display Active, Resting and Discover in text. Explain the qualifying habit, days counted and how to return. Keep experimental Gear optional under Quests.
- One eligible date gives at most one point each for a meal, training and recovery. Fourteen XP raises the shared level. Water alone adds no XP. Corrections recalculate totals. Demo history resets on reload. Appearance is independent of demo history.

## Visual grammar

| Role | Rule |
| --- | --- |
| Canvas | Use bg inside the phone, canvas outside. Constrain the app to 500 px. Start tests at 390 × 844. |
| Surfaces | Use surface for cards and navigation, soft for quiet controls, rail for empty progress. Thin line borders. Avoid stacking cards inside cards. |
| Text | Use ink for content, dim for metadata, danger for destructive choices. DM Sans variable. Token tuples are CSS px followed by weight. Body line height 1.4, prose 1.55, screen titles 1.13. |
| Actions | Use ink with bg text for primary actions. Use accent with onAccent text for selected controls, the center plus and active roster count. Include a check or selected state. |
| Layout | Use 4, 8, 12, 16, 20, 24 and 32 px intervals. About 5% screen gutters, 12 px between cards, 24 px between sections. Buttons 15 px radius, cards 20, sheets 27. |
| Brand | Use [mark.svg](brand/mark.svg) at 20 px or more. Keep 25% clear space. Use [lockup.svg](brand/lockup.svg) on light or [lockup-light.svg](brand/lockup-light.svg) on dark. Use the [app icon](brand/icon.svg) for launchers. |
| Icons | Lucide line icons, typically 21 px with 1.85 stroke. Give icon-only controls an accessible name. Aim for 44 × 44 px minimum hit areas. |

## Components and behavior

- Use ui.js helpers `btn`, `cta`, `row`, `block`, `track` and `show`. A sheet has one title, close control, required fields, one primary action, and scrolling above the keyboard. Keep the main dock outside the scrolling content.
- A metric shows its label, value with unit, and one comparison or remaining amount. Keep data colours consistent across themes. Use text equivalents for charts. Avoid red warnings for missed days.
- Selectors use buttons with aria-pressed. Expose focus visibly. Support keyboard dismissal, reduced motion and text zoom. Aim for WCAG AA text contrast. Confirm deletions or provide Undo. Use calm, specific language such as “One more training day for Atlas”.
- Theme uses `og-theme` and `og-accent` on the same origin as the original app. Light and Peach are the defaults. Both modes accept all seven accents. No account is required. If storage is unavailable apply changes for the session. Update tokens.json first, then regenerate tokens.css and both pages. Do not use system-wide colour inversion.

## Before delivering

Check 360 × 740 and 390 × 844, desktop framing, light and dark, first use, no entries, partial progress and a level-up. Verify sheets, dock, offline fallback and labels. Test a repeated log, undo, and restoring a resting persona. Keep the original journal accessible. Never include real workout exports, API keys or user credentials in a demo.
