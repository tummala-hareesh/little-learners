# Plan: Little Wonderhands

Owner decisions 2026-12-17: the project is renamed **Little Wonderhands** (kids say "Wonderhands"). One micro app
per topic stays the core. Every topic follows the same six-stage pipeline. Nothing below is built yet; each step
starts with failing tests (TDD), then the code, then `npm test` green, then review.

Status key: ☐ not started · ◐ in progress · ☑ done · ? needs owner approval

## Owner decisions (2026-12-17)

| Topic | Decision |
|---|---|
| Teach media (stage 1) | Built-in narrated animation (SVG/CSS + Kokoro clips, both voices). No video embeds. |
| Build budget (stage 6) | New purchases ≤ $10 CAD per project, household items first. The grown-ups page shows a cost band ("$ · under $5"), not exact prices: an exception to the no-price rule for material estimates only. |
| Review | 5 logo variants, then 3 landing page variants, before either is built in. |
| Buy links | Owner wants paid (affiliate) links in the grown-ups section only. Open: Amazon's policy judges the whole site, so the grown-ups section may need its own address. See Step 4f. |

## The pipeline (every topic)

| # | Stage | Where | Who | What it is |
|---|---|---|---|---|
| 1 | **Watch** | the micro app, new first mode | child | A 30–60 s narrated animation that teaches the topic. Built in (SVG/CSS + voice clips), works offline. |
| 2 | **Play the quiz** | the micro app (exists) | child | Round rules stay: one retry then lock, shield only if all right. |
| 3 | **Explore together** | grown-ups page | grown-up + child | Talk prompts, find-it-at-home, new words (Ontario K A1.3). |
| 4 | **Paper and pencil** | grown-ups page | child, grown-up helping | 5 free printable pages per topic: print from the browser, no PDF reader needed. |
| 5 | **Build book** | Amazon print-on-demand | grown-up buys | 30–60 page cut, colour and build book, in a **colour** and a cheaper **black-and-white** edition, each with 3–4 low-res preview pages. |
| 6 | **Build it for real** | grown-ups page (Wonderhands Workshop) | grown-up + child | A budget build from household materials, with an itemised materials list: quantity, per-child scaling, have-it ticks, shopping list, buy links. |

Stages 1–2 are for the child alone: no links out. Stages 3–6 are grown-up pages behind the grown-ups corner.

## Step 0. Housekeeping (before any code)

- ? Merge PR #45 (extras for all 8 games, settings gate, Render drop) into `main` first, so the rename starts clean.
- Drop the unpushed commit `af8a045` (the little-learners-app address); the new address replaces it.
- Owner: create the GitHub organization `littlewonderhands`; register `littlewonderhands.ca` and `wonderhands.ca`;
  search "Wonderhands" on CIPO.
- Later, with owner approval: transfer the repo to `littlewonderhands/littlewonderhands.github.io`, enable Pages,
  add a redirect from the old address.

## Step 1. Name and logo

**Logo (locked 2026-12-17): "W · Overlap"**, original palette. A "w" of two strokes: big pink #ff8a9e (grown-up)
in front of small blue #3fb8e6 (child), yellow #ffc93c sparkle (wonder) above. Chosen after hand drawings (F/G/H),
six flat concepts and a shape × palette board (https://claude.ai/artifact/J3dCfeeYxF2tcK8wuyvf7i).
Source of truth: `tests/brand/logo.js` (colour, one-colour, favicon). Done on branch `feat/little-wonderhands-brand`.

**Tests first** (`tests/brand/`)
- No page a person can reach says "Little Learners" (hub, welcome, every app, every extras page and print, books).
- Every page has the new favicon data URI and the page title ends with "Little Wonderhands".
- The logo SVG on the welcome page and the hub is the same markup (copied, not redrawn).

**Then**
- Replace the name in the hub, welcome page, 8 apps, 8 extras pages, 40 prints, 8 books, README, CLAUDE.md, golden
  rules, `docs/learning-loop.md`.
- Hub name clip: checked, the hub never speaks the brand, so no new clips. (If it ever does, new Kokoro clips in both voices.)
- localStorage keys: keep `ll.*` (renaming would reset families' voice choice), noted in the README.
- Books: `site:` becomes the new address; re-run `node tools/book.js <id>` for all 8.

## Step 2. Design system: modern, sleek, kid-friendly, easy on the eyes

One shared set of design tokens, copied into every page like the round-rules block (tested identical).
- Soft off-white background (no pure white), muted pastel accents, navy text; WCAG AA contrast for all text.
- Large rounded type (Fredoka with a system fallback), 44 px minimum touch targets, generous spacing.
- Calm motion: no flashing, nothing faster than 3 changes a second, every animation stops under
  `prefers-reduced-motion`.
- Optional evening mode (dimmer colours) from the settings gate.

**Tests first** (`tests/design/`): the token block is identical everywhere; text/background pairs pass AA
contrast (computed in the test); no `#fff` page background; reduced motion turns animations off.

## Step 3. Landing page

The welcome page becomes the Little Wonderhands landing page. ? 3 variants for approval (the locked Playroom layout
is one of them), with clear section breaks.
- Hero: logo, "Tiny hands, big wonder. Ages 3 to 6.", one button into the playroom.
- The core idea: the six stages as one simple picture (watch, play, explore, paper, book, build).
- Montessori-inspired and Ontario Kindergarten (2026): a short paragraph and the expectation codes covered.
- The topics (micro apps), "more topics coming".
- For grown-ups: free prints, the books (colour or black and white), real builds on a budget.
- Privacy promise: no accounts, no tracking, works offline.

**Tests first** (`tests/site/`, `tests/welcome/`): sections in order, every link relative or an allowed Amazon
link, no horizontal scroll on phone, tablet and laptop, keyboard reachable, fits the design tokens.

## Step 4. The pipeline in each micro app (pilot Shape Friends, then the other 7)

**4a. Watch mode (stage 1).** A new first mode in each app: a short narrated animation of the topic, skippable,
replayable, captions on screen. Content table `LESSON` (scenes: what is drawn, what is said, how long).
- Tests first: the mode exists and opens first for a new player; every lesson clip exists in both voices;
  reduced motion shows still frames; no media request leaves the site; Skip and Replay work by keyboard and touch.

**4b. Quiz (stage 2).** Unchanged; round rules tests already cover it.

**4c. Explore together (stage 3).** Grown-ups page gets a "Talk and find" block per topic with new words.
- Tests first: every app's extras page has the block, 3–5 prompts, short text.

**4d. Paper and pencil (stage 4).** The 5 prints stay HTML pages printed by the browser (works on phones,
tablets and laptops, no PDF reader). Add a big Print button, a print-only stylesheet, black-ink-friendly art, and
an optional "Save as PDF" that uses the browser's own print dialog.
- Tests first: each print fits one Letter and one A4 page (exists), the Print button calls `window.print()`,
  print CSS hides buttons, images are inline so nothing is missing offline.

**4e. Build books (stage 5).** Each book gets two editions.
- `BOOK.editions = [{ ink: "color", isbn, status, url }, { ink: "bw", isbn, status, url }]`.
- `node tools/book.js <id> --ink color|bw` makes both PDFs and 3–4 low-res preview pages per edition
  (≤ 240 px wide, ≤ 12 KB each).
- The extras page shows both editions side by side; no prices on the site (Amazon shows them).
- Tests first: both editions listed, 3–4 previews each, previews within size limits, links plain Amazon URLs.

**4f. Wonderhands Workshop (stage 6).** Project cards as in the spec: materials with quantity per child, household
vs buy, substitutes, tools, steps with grown-up-only steps marked, talk prompts, time, age, mess.
- Buy links: grown-up pages only. Amazon's Associates policy (Participation Requirements 1(f)) makes sites
  "directed toward children" unsuitable and judges the whole site, so tagged links need the grown-ups section on
  its own address with no games (option B in the spec). Until then, links are plain and go through one table, so
  tags switch on in one place.
- Budget rule: household items first; new purchases ≤ $10 CAD per project; cost band shown, not prices; every bought item has
  a household substitute where one exists.
- Shopping list: tick what you have, scale for 1–4 children, print or copy the list, buy links (see Step 4f
  decision on affiliate links).
- Tests first: every app has at least one project; totals scale correctly; ticks persist on this device only; every
  bought item has a link and a search term; links are on grown-up pages only; budget fields present.

## Step 5. Every device: phone, tablet, laptop

- Playwright projects for a phone (Pixel 7, exists), a tablet (iPad mini, portrait and landscape) and a laptop
  (1280×800, exists).
- Tests first: no horizontal scroll, all tap targets ≥ 44 px, the main play area fits without scrolling on each
  device, text never under 16 px on the child's screens.

## Step 6. Documents

- README: new name, the six-stage pipeline, devices, printing, editions, workshop.
- `docs/learning-loop.md` → rewritten as the six-stage pipeline.
- Golden rule book (local only): new rules for Watch mode, prints, editions, budget builds, buy links, design tokens.
- CLAUDE.md (local only) and the product spec updated.

## Order of work

1. Step 0 housekeeping → 2. Step 1 logo approval, then rename → 3. Step 2 design tokens → 4. Step 3 landing page →
5. Step 4 on Shape Friends (4a–4f) → 6. Step 4 on the other 7 games, one PR each → 7. Step 5 runs from step 3
onward → 8. Step 6 alongside each step.

Each step is one branch and one PR, with `npm test` green and a review before merging.
