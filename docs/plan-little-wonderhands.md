# Plan: Little Wonderhands

Owner decisions 2026-12-17: the project is renamed **Little Wonderhands** (kids say "Wonderhands"). One micro app
per topic stays the core. Every topic follows the same six-stage pipeline. Nothing below is built yet; each step
starts with failing tests (TDD), then the code, then `npm test` green, then review.

Status key: ☐ not started · ◐ in progress · ☑ done · ? needs owner approval

## Owner decisions (2026-12-17)

| Topic | Decision |
|---|---|
| Teach media (stage 1) | Built-in narrated animation (SVG/CSS + Kokoro clips, both voices). No video embeds. |
| Build budget (stage 6) | New purchases ≤ $20 CAD (bands $ < 5, $$ < 10, $$$ < 20; owner 2026-12-17, was ≤ $10) per project, household items first. The grown-ups page shows a cost band ("$ · under $5"), not exact prices: an exception to the no-price rule for material estimates only. |
| Review | 5 logo variants, then 3 landing page variants, before either is built in. |
| Prints per game | No fixed number (owner 2026-12-17, was exactly 5). The owner picks which prints show, and their order, in one file. |
| Grown-ups page size | When it doesn't fit one phone screen, the rest continues on page 2, 3… (owner 2026-12-17). |
| Links on grown-up pages | Reference sources (like the welcome page's) are allowed, besides the plain Amazon book link (owner 2026-12-17). |
| Small parts | Remove anything a child could choke on from every craft, print and build; never just warn (owner 2026-12-17). |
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

**Approved and built 2026-12-17 (branch `feat/design-tokens`).** Preview: https://claude.ai/artifact/7bzjY1upP7ce3sQM353V5B
Evening mode: Off / On / Match device, off by default. Hub tiles lilac and pink softened (#c6a8ff, #ffa8bd) so
labels pass AA in evening mode too.

**Found (audit 2026-12-17, every page, phone size):** all text passes WCAG AA except the shared coral `--accent`
#ff6b6b: the white ▶ on the next button is 2.78:1 in all 8 games, and coral text on white in Word Pictures and Number
Pals. Each game already has a `:root` block with the same keys (`--ink --card --accent --accent-dark --ok --hl`) plus
its own `--bg --slot --slot-edge` (and a few extras like `--cell`, `--sea`).

**Plan**
- 2a Shared token block `/* ---------- design tokens (the same in every page) */` in the hub, 8 games and extras
  pages: `--ink #1d3557`, `--soft #53637a`, `--card #fffdf8` (was #ffffff), `--accent #e05252` (white on it 3.8:1),
  `--accent-dark #b23b3b`, `--ok`, `--hl`, brand `--pink --blue --yel`, radius and shadow. Game-specific values stay in a
  separate per-app block.
- 2b Each game's `--bg` softened 30% toward the landing cream #fbf7f0 (keeps its own colour).
- 2c Evening mode: a toggle in the grown-ups settings (hub corner and each game's settings gate), shared key
  `ll.evening` on this browser; turns on `:root[data-evening]` = dimmer, warmer colours (a filter on the page, so
  pictures and emoji dim too). Off by default.
- 2d Motion audit: no flashing, nothing repeating faster than 3 times a second, every animation off with reduced motion.

**Tests first** (`tests/design/`): the token block is identical on every page; computed contrast of every visible
text against its background passes AA (4.5:1, 3:1 for large text) on every page, day and evening; no pure white page
or card backgrounds; reduced motion leaves no running animation; evening mode persists across pages and reloads.

## Step 3. Landing page

**Done 2026-12-17 (branch `feat/little-wonderhands-brand`).** Owner picked option 3 "Two hands" from 3 variants
(https://claude.ai/artifact/NXPJC2fxVMNvAC98PqVW7w) and reviewed every text. Built into `welcome/index.html` (the playroom
stays the site's front door):
- Navy top bar: logo, "learn · connect · build", How it works · Topics · Builds · Questions, a yellow Play button.
- Hero "A big hand, a small hand, and something to wonder about."; the W ball bounces off the walls of the picture
  area, glides home and stops at 15 s (owner: settle in 10–20 s); at rest with reduced motion.
- Three acts (Learn: Watch, Play · Connect: Explore together, Paper and pencil · Build: Design it for real, Build it for
  real); "coming soon" on Watch, Design it for real, Build it for real.
- Topics: every playroom game with Play and Grown-ups page links (heading counts the games).
- "Every build it for real, itemized to your budget": tags Age / Help / Budget (under $5 · $10 · $20) / Steps (pictures,
  animation; no video); the Shape Friends box truck as the example.
- Fits any screen; 8 questions (top 3 shown, "See 5 more questions" opens the rest), with sources (CPS Caring for Kids, Montessori Canada, Wikipedia, Ontario Ministry).
- Footer links, © 2026 Little Wonderhands. Fredoka + Nunito. Canadian spelling (owner 2026-12-17).
- Tests: `tests/welcome/welcome.spec.js` (sections, steps, topics, links allowlist, money = bands only, spelling,
  motion, phone fit, 44 px targets, file://).

## Step 3b. Safer crafts (done 2026-12-17)

Swapped bottle caps, buttons, pebbles, sequins and found feathers for safe household items; "torch" → flashlight,
"miles" → kilometres. Tests: crafts, prints, books and the welcome example ask for nothing small enough to choke on.
Still to do: Sign Spotters uses UK sign names and looks (give way, no entry, road works, red-triangle school sign);
Ontario's are yield, do not enter, construction (orange diamond) and school zone (yellow-green pentagon). Needs the
owner's go-ahead: game table, art, clips in both voices, prints and book.

## Step 3c. Grown-ups pages: prints config and more pages (done 2026-12-17)

- **Config file** `hub/extras-config.js` (served with the site, works from `file://`): for each game, the list of
  prints to show, in order, by name (`"flat-shapes"` = `print-flat-shapes.html`). A game left out shows all its
  prints. The print files and each page's `PRINTS` table stay the catalogue; the config only picks.
- **Pages** `extras/index.html?page=2`: page 1 = up to 6 prints, the book, and up to 3 folded cards (activities,
  then builds; 2 when more pages follow, so the pager fits). The rest continue 6 folded cards per page (prints over 6 first). Next ▶ / ◀ Back at the bottom,
  "Page 2 of 3".
- Tests first: an unknown print name in the config fails; a game left out shows all; the order follows the config;
  with a stubbed config of 8 prints, prints 7–8 are on page 2; every page of every game fits a phone screen with the
  cards closed; Next/Back work by keyboard; page numbers out of range go to page 1; tests drop the "exactly 5" rule.

## Step 3d. Do it together: hands-on activities (first 16 built 2026-12-17)

The two strongest ideas per game, as folded cards on the grown-ups pages (table `ACTIVITIES`), shown before the
projects. Four new prints: Race to 10 board, Dot cards, Letter tiles, Bird count. Sources are linked only when the
page could be opened and checked; cards without one show none.

| Game | Built |
|---|---|
| Shape Friends | Mystery shape bag, Bird's-eye builder |
| Number Pals | Race to 10, Quick-look dots |
| Word Pictures | Build it on the table, Family post office |
| Sign Spotters | Safety boss walk, Be-seen flashlight test |
| Animal Explorers | Animal-track cookies, 15-minute bird count |
| Cloud Makers | Snow-jar meltdown, Sweaty glass |
| Animal Detectives | Spot my mistake, Tricky twins: act it out |
| World Explorer | Floor-map continent hop, Family food story |

Next: the rest of the researched ideas, and the ideas that go across all games. Voice callers and timers come later.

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
- Budget rule: household items first; new purchases ≤ $20 CAD per project ($ < 5, $$ < 10, $$$ < 20); cost band shown, not prices; every bought item has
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
