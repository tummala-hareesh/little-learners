# The learning loop: spark → continue with a grown-up → practise

How every Little Wonderhands micro app reaches past the screen without breaking what makes the project what it is:
one file per app, no build step, no tracking, nothing leaves the device.

**Positioning (owner decision, 2026-12-16).** The games are the *spark*, not the whole lesson:

| Stage | Where | Who | What |
|---|---|---|---|
| 1. Spark | the micro app | child (with a grown-up nearby) | A short, voiced game makes the child curious about the topic. |
| 2. Continue | the app's grown-ups extras page | grown-up and child | Things to talk about, a find-it-at-home challenge, a craft to make for real. |
| 3. Practise | paper | child, grown-up helping | 5 free one-page prints; then the app's 30–60 page paperback on Amazon. |

Status: step 3 (prints, book, crafts) is required for every app and built for Shape Friends as the pilot. The
sections below map the older four-step plan onto this: *find it* and the crafts are stage 2, *print it* and the
book are stage 3, *practise* weighting inside the game supports stage 1.

---

## 1. The detail

```
   ┌──────────────┐     ┌────────────────────┐     ┌──────────────────┐     ┌───────────────────┐
   │ 1. PLAY      │ ──▶ │ 2. FIND IT         │ ──▶ │ 3. PRINT IT      │ ──▶ │ 4. PRACTISE       │
   │ the app      │     │ a real-world       │     │ free pages for   │     │ next round leans  │
   │ (exists)     │     │ challenge, spoken  │     │ grown-ups to     │     │ on what was hard  │
   │              │     │ on the finish      │     │ print at home    │     │ (on this device)  │
   └──────────────┘     └────────────────────┘     └──────────────────┘     └───────────────────┘
          ▲                                                                           │
          └───────────────────────────────────────────────────────────────────────────┘
```

Each step is **optional and independent**. An app can adopt 2 without 3, or 4 without 2. Nothing in the loop
ever blocks play, asks for money, or needs an account.

Principles (from early-years practice — NAEYC developmentally appropriate practice, Harvard "serve and return"):

- **Learn by doing.** Touch, move, build, find — not watch.
- **Link to real life.** Every concept should be findable in the child's own home or street.
- **A grown-up in the loop.** Challenges and printables are things to do *together*.
- **Repetition with variation.** Same idea, different form: on screen, on paper, in the kitchen.
- **Never punitive, never timed.** Speed is not mastery. No scores to beat, no leaderboards, no streaks.

---

## 2. What already exists (verified in the code)

| Piece | Where | What it does |
|---|---|---|
| Content tables | each `apps/<id>/index.html` | Every app keeps its content in tables (`OBJECTS`, `WORDS`, `SCENES`, …) separate from game logic. The loop adds tables; it does not need a shared engine. |
| Levels | most apps | A *Little* / *Big* choice already splits easier from harder content (e.g. `big: true` in Shape Friends). This is the age adaptation; no separate age-band system is needed. |
| Finish screen | each app | `index === deck.length`. Where step 2 hangs. |
| Play log | `ll.plays` in `localStorage`, written by `recordRound()` in every app, shown in the hub's grown-ups corner | **Only** rounds and stars per day per app, kept 30 days. No answers, no mistakes, no per-item data. |
| Grown-ups corner | hub `index.html`, behind a 2 s hold on ⚙️ | Voice choice, play log, "Clear play log". Where step 3 is linked from. |
| Clips | `apps/<id>/audio/` + `audio-m/`, Kokoro, build-time | Every spoken line exists in both voices. Step 2 adds clips, the same way. |

---

## 3. The four steps, generically

### Step 1 — Play *(exists)*

No change. The loop hangs off the end of a round.

### Step 2 — Find it: a real-world challenge on the finish screen

After the celebration, the app speaks and shows **one** short challenge that sends the child into the real world
with a grown-up.

- Spoken and shown, never a link. Never required: ▶/🔁 still work immediately.
- One challenge per round, chosen from what was in the round when possible.
- Phrased as an invitation, not a task: "Can you find something round at home?"

**Content table** (one per app):

```js
// Real-world challenges for the finish screen. k: clip name ch-<k>. say: spoken and shown.
// about: optional item key; preferred when that item was in this round. level: optional "big".
const CHALLENGES = [
  { k: "round",  say: "Can you find something round at home?", about: "circle" },
  { k: "wheels", say: "Count the wheels on a car outside!",     about: "circle" },
  { k: "box",    say: "Find a box. How many flat faces does it have?", about: "cuboid", level: "big" },
];
```

- Clips: `ch-<k>` in both voices; text in `PHRASES`/`DEVICE_PHRASES` for device voices.
- Grammar and tone rules as for all child-facing copy.

Examples for other apps:

| App | Example challenge |
|---|---|
| Number Pals | "How many spoons are in the drawer?" |
| Word Pictures | "Can you find something that starts with *c*?" |
| Sign Spotters | "Next walk, spot a stop sign!" |
| Animal Explorers | "Look for a bird outside. Is it staying for winter?" |
| Cloud Makers | "Breathe on a cold window. What do you see?" |
| World Explorer | "What's in your kitchen that came from far away?" |

### Step 3 — Print it, read it, make it: the extras page *(required; Shape Friends exists)*

Every app has a grown-ups page, `apps/<id>/extras/index.html`, with three things:

1. **Exactly 5 free one-page prints** — reference posters, match/sort sheets, a make-it activity, a found-it checklist.
2. **A 30–60 page print-on-demand paperback**, with 3–5 of its pages viewable as deliberately low-quality previews.
3. **Craft projects** — something real to build from the app's ideas, with the list of materials and the steps.

**Format: HTML with print CSS, not stored PDFs.**

- `apps/<id>/extras/print-<name>.html` — one self-contained file per page, same rules as an app (inline CSS, no
  dependencies, works offline and from `file://`).
- Because it lives under `apps/`, it is already published by `tools/build-site.sh`; no change to the deploy
  whitelist or `ALLOWED_TOP`.
- Reuses the app's own drawings and words (copied from its content tables), so paper matches screen.
- One page that fits **both Letter and A4** (content area 186 × 250 mm inside 12 mm margins), black outlines on
  white, no full-colour fills (ink-conscious). The browser's *Save as PDF* gives a PDF for free.
- A ◀ Back link to the extras page and a 🖨 Print button; both hidden in print.
- A plain-text footer (no link): "Little Wonderhands · <app> · free to print · Also a paperback: <title>".

**The book.** Its interior is `books/<id>/book.html` (8.5 × 11 in, black ink, no bleed, KDP-safe margins), outside
the published site. `node tools/book.js <id>` checks it (30–60 pages, even, nothing off a page), writes the
upload-ready PDF to `books/<id>/out/` (git-ignored), and renders the pages listed in its `BOOK.peeks` as tiny
(≈ 204 × 264 px), PREVIEW-stamped JPEGs into `apps/<id>/extras/peek-*.jpg`. The extras page shows them small and,
when tapped, only bigger and blurrier. It names the book and says "coming soon" or "on sale: search for <title> /
ISBN"; it never links to a shop and never shows a price. The free prints stay free; the book is the bound,
longer version. Book activities avoid cutting, so no page needs a blank back.

**Where it is linked from:** the hub's grown-ups corner only (behind the hold), never from a screen a child
can reach. The app's `APPS` entry names it:

```js
{ id: "shape-friends", …, extras: "apps/shape-friends/extras/index.html" }
```

Each page of the extras page must fit one phone screen (390 × 844) with the craft projects closed; what doesn't fit
continues on page 2, 3… (`?page=2`). Which prints show is set in `hub/extras-config.js`.

Typical prints per app (5 in all):

| Kind | Purpose |
|---|---|
| Reference poster | The items of the app with names, one page. |
| Match / sort sheet | Draw a line, circle the odd one out, sort into groups. |
| Make-it activity | Cut, glue, build, count — with a version for Little (pre-drawn, match and glue) and Big (free build, count, explain). |
| Found-it checklist | Things to find at home as a tick-list for the fridge. |

Activity pages follow **Discover → Identify → Count → Combine → Create → Explain**, accept many right answers,
and say on the page: *grown-up help with scissors; glue sticks, not liquid glue; no small loose pieces for
under-3s.*

### Step 4 — Practise: the next round leans on what was hard

Inside each app, items the child found hard come up a little more often. That's all. No profiles, no event
log, no dashboard required.

**Storage:** one key per app, totals only.

```js
// ll.<id>.practice — on this device only, never sent anywhere
{ v: 1, items: { "oval": { seen: 7, missed: 3 }, "circle": { seen: 9, missed: 0 } } }
```

Rules:

- Count **first tries only**: `seen += 1` when an item is asked, `missed += 1` if the first answer was wrong.
  Hints, retries and time taken are **not** recorded and never count against the child.
- Weighting is gentle and transparent: weight = `1 + min(missed, 3)`. Every item stays possible;
  nothing is ever removed or locked.
- Halve all counts on the first round of each new day (old mistakes fade).
- Only items with a stable key are tracked (the same `k` used for clip names).
- "Clear play log" in the grown-ups corner also clears every `ll.*.practice` key.
- Storage blocked or full → play goes on unchanged (same `try/catch` pattern as `recordRound()`).

Not stored, ever: names, ages, photos, voice, free text, timestamps finer than a day, anything per tap or per key.

**Later, optional:** a line per app in the grown-ups corner — *"Shape Friends: oval and rhombus could use
another look"* — read from the same key. Only after parents ask for it.

---

## 4. Adopting the loop in an app — checklist

Do the steps that make sense for the app, in this order.

**Step 2 – challenges**
- [ ] `CHALLENGES` table (3–8 entries, mix of Little and Big).
- [ ] Shown and spoken on the finish screen after the praise; doesn't delay ▶/🔁.
- [ ] `ch-<k>` clips in `tests/<id>/clips.js`, generated in both voices; device-voice text in sync.
- [ ] Tests: content test checks clips exist; play test checks a challenge is spoken and shown on finish.

**Step 3 – extras (required)**
- [ ] `apps/<id>/extras/index.html` with `PRINTS`, `ACTIVITIES` (2 or more), `BOOK` and `CRAFTS`, and its prints listed in `hub/extras-config.js`; `extras` on the app's `APPS` entry.
- [ ] 5 × `extras/print-*.html`, one page on Letter and A4.
- [ ] `books/<id>/book.html` (30–60 pages); `node tools/book.js <id>` for the PDF and the 3–5 previews.
- [ ] `tests/extras/` covers it automatically once `extras` is set.

**Step 4 – practice**
- [ ] `ll.<id>.practice` read/write with the rules above.
- [ ] Deck building uses the weights.
- [ ] Hub "Clear play log" clears it.
- [ ] Tests: seeded play with a deliberate first-try miss makes that item more frequent in the next deck;
      a cleared log resets it; blocked storage doesn't break play.

**Every app, whatever it adopts**
- [ ] README and the `APPS` entry's `skills` still describe the app accurately.
- [ ] `npm test` passes.

---

## 5. Worked example: Shape Friends

Already there: 13 flat shapes, 6 solid shapes, Little/Big levels, Meet (tap the parts, watch it change),
Build (house, butterfly, boat, rocket, turtle) and Find (shapes in real objects).

| Step | Shape Friends |
|---|---|
| 2 | "Can you find something round at home?", "Find a box — how many flat faces?", "Is your plate a circle or an oval?" |
| 3 | *Built:* prints — flat shapes poster · solid shapes poster (with "flat or solid": circle ↔ cylinder, square ↔ cube…) · match the shape · build a truck (cut & glue) · shape hunt checklist. Book — *Little Wonderhands Shape Builders*, 34 pages. Crafts — box truck, sponge shape stamps, straw and dough shapes. |
| 4 | Find mode leans on shapes missed first time; Build is creative and is **not** tracked |

Accuracy notes for the posters: use the app's names (*rhombus*, not *diamond*; *cuboid*, as in `SHAPES_3D`);
a square is also a rectangle and a rhombus — don't print anything that says otherwise; faces/edges/corners only
on the Big versions.

---

## 6. The printed book

Now part of step 3 (see above). Still true:

- **Amazon link on grown-up pages only** (owner decision 2026-12-16): the extras page and the landing page may link
  to the book's Amazon page once it is on sale; game screens and hub tiles never link out. No price on the site.
  Note: a 2-second hold is not an adult-only gate under app-store kids' rules; revisit if the games ever ship as
  store apps.
- **Never** an affiliate tag or tracking pixel.
- Print cost and royalty: check the publisher's own calculator before pricing (KDP, Dec 2026: black-ink
  paperback 24–110 pages has a flat print cost; royalty is higher at or above US$9.99).
- The real sales channel is the free prints themselves (fridges, classrooms, parent groups) carrying the book's
  name in their footer.

---

## 7. Out of scope (on purpose)

- Accounts, sign-in, cloud sync, child profiles, names or ages.
- Per-tap or per-answer event logs, analytics, mastery scores, machine learning.
- A shared "learning engine" or JS modules across apps (each app stays one file; content tables are the engine).
- Any server, anything sent off the device, any third-party script.
- Rewards that create pressure: streaks, timers, leaderboards, "you lost".

If one of these ever seems necessary, write it up as a separate proposal first; it would change the project's
promise ("No accounts. No tracking. Nothing leaves this device.").

---

## 8. Evaluating it honestly

- Informal: watch a child with a grown-up play a round, do the challenge, use a printable; ask the grown-up
  what worked. With consent, and no recordings kept.
- Don't claim learning gains. Research on educational apps shows mixed, app-dependent effects; it says nothing
  about these apps specifically.
- Signals that it's working: grown-ups print pages, children bring found objects to show, nobody gets upset.

---

## 9. Open questions

1. Age range: the project says 3–6. Do any printables target 7, or stay within 3–6?
2. ~~Letter vs A4~~ — decided: every print fits both.
3. Should the grown-ups corner offer a single "print everything for this app" page?
4. Which app goes first after Shape Friends? (Number Pals and Sign Spotters have the most obvious real-world challenges.)
5. ~~Is the printed book wanted at all?~~ — yes (2026-12-16): every app gets one.
6. ~~Where does the store link go?~~ — grown-up pages (extras, landing) and the README.

## 10. Suggested order

1. Shape Friends: step 2 (challenges).
2. Shape Friends: step 3 — **built** (5 prints, 34-page *Shape Builders* book + 4 previews, 3 craft projects).
3. Shape Friends: step 4 (practice weighting in Find).
4. After the owner confirms Shape Friends: roll step 3 out to the other apps, one PR per app; then step 2.
5. Revisit the parent summary line and the book only if families ask.
