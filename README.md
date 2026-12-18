# Little Wonderhands

Voice-narrated early-learning games for young children (about ages 3 to 6), built to be the start of learning
at home, not the whole of it:

1. **Spark:** a short, talking game makes a child curious about shapes, letters, numbers, signs, animals…
2. **Continue with a grown-up:** each game's grown-ups page gives you things to talk about, find at home and
   make together.
3. **Practise on paper:** free one-page prints for every game, and a longer paperback for those who want one.

Every game talks, so a child who can't read yet can still play on their own. Big pictures, big buttons, short
happy words, and nothing to sign up for.

**Play it:** https://tummala-hareesh.github.io/little-learners/

<p align="center">
  <img src="docs/images/hub.png" alt="The Little Wonderhands home screen with two big picture tiles" width="260">
  <img src="docs/images/shape-friends.png" alt="Shape Friends asking the child to find the cube" width="260">
  <img src="docs/images/word-pictures.png" alt="Word Pictures with letter tiles to spell a word" width="260">
</p>

**Logo:** a "w" made of two strokes, a big pink one (the grown-up) in front of a small blue one (the child), with a
yellow sparkle (wonder) above. It is the favicon of every page, sits in the playroom and welcome page headers, and
appears in one colour on the prints and the books' title pages. The one source is `tests/brand/logo.js`.

## Contents

- [The games](#the-games)
- [Our promises](#our-promises)
- [Using it](#using-it)
- [How it's built](#how-its-built)
- [Development](#development)
- [Adding content](#adding-content)
- [Off-screen extras](#off-screen-extras-prints-book-crafts)
- [Adding a new game](#adding-a-new-game)
- [Contributing](#contributing)
- [Licence](#licence)

## The games

### Playroom (the home screen)
Each game is a big picture tile. **Tap a tile once** and it says the game's name ("Shape Friends! Meet and build!").
**Tap it again**, or press the big ▶, to start. A quick double-tap only picks the tile, so the name is always
heard first. Every game has a 🏠 button that comes back here.

### 🔺 Shape Friends (ages 3–6)
Three games, chosen in ⚙ settings:
- **Meet** (opens first): tap a shape's corners or sides to count them aloud, hear what makes it that shape, then watch
  it change. "Skinny! Upside down! Is it still a triangle? Yes!"
- **Build**: put shapes together to make a house, a butterfly, a boat, a rocket and a turtle, which come alive when
  finished. Drag a piece, or tap it and then tap its place.
- **Find**: a quiz with two kinds of question.

In Find:
- **"Find the triangle"**: tap the real-world object with that shape (a pizza slice, a kite, a dice…).
- **"What shape is this?"**: an object is shown, tap its shape name.

It covers 13 flat shapes (circle, square, triangle, rectangle, star, heart, oval, semicircle, rhombus, trapezoid,
pentagon, hexagon, octagon) and, in Find, 6 solid shapes (sphere, cube, cone, cylinder, pyramid, cuboid), using 37
everyday objects. The Little level uses the first seven flat shapes; Big uses them all. Settings: game, level, 3, 5 or
10 in a round, and for Find 2D, 3D or both and 2–4 choices.

**Off the screen (grown-ups corner → 🖨 Prints, book & crafts):** five free one-page prints (flat shapes poster,
solid shapes poster, match the shape, build a truck, shape hunt), low-quality previews of a 34-page paperback,
*Little Wonderhands Shape Builders*, and three things to make for real (a box truck, sponge shape stamps, straw and
dough shapes) with what you need for each.

### 🐱 Word Pictures (ages 4–6)
A hidden picture and scrambled letter tiles. The child spells the word letter by letter. When it's done, the
picture appears and the word is **sounded out by phonics groups** (c‑a‑t, sh‑i‑p), each group lighting up as
it's spoken, then said whole.

There are 52 words from 2 to 6 letters (ox, cat, fish, apple, rabbit…). Settings: which word lengths to use
(pick several), and 3, 5 or 10 words per round. On a computer, children can also type the letters.

### 🐞 Number Pals (ages 3–6)
Counting with a voice that counts along. Two kinds of question, mixed in each round:
- **"How many bugs?"**: tap each thing to count it (each tap says the next number and shows it), then tap the
  right numeral. A wrong numeral just says "Let's count again!" and counts from one together.
- **"Show me 4 bugs"**: tap things into the 🧺 basket (counted aloud), tap one in the basket to take it out,
  then press ✅.

Settings: How many?, Show me or both, numbers 1–5 or 1–10, and 3, 5 or 10 questions per round. On a computer,
the digit keys answer "How many?" (0 is ten). Its girl/boy clips are made with the Kokoro voice generator
(see below). A "Number words" mode (spell ONE to TEN) is planned.

### 🚦 Sign Spotters (ages 3–6)
Road signs are shapes that mean something. Two kinds of question, mixed in each round:
- **"Find the stop sign!"**: tap the right sign out of three. The game says its name, its shape and what it
  means ("Stop sign. It's an octagon. Stop!").
- **Road trip**: a car drives up to a traffic light or a sign and waits. Tap 🛑 Stop, 🐢 Slow down or ✅ Go and
  the car obeys. At a walk sign the car stops and Teddy crosses with a grown-up.

Eight signs that look much the same in most countries: stop, traffic light, walk, crossing, school, road works,
give way and no entry. Every line about crossing says "with a grown-up" and "look and listen". Settings: Find the
sign, Road trip or both, and 3, 5 or 10 questions per round. On a computer, 1–3 pick an answer and S/G mean stop/go.
Its girl/boy voices are clips generated with Kokoro, like every other game.

### 🦔 Animal Explorers (ages 3–6)
What animals do in winter, and which group they belong to. Two kinds of question, mixed in each round:
- **Winter ways**: "Bear! What does it do in winter?" Tap 😴 Sleep, 🧳 Trip or 🧣 Stay. The game says the real
  word ("That's called hibernating" / "migrating") and one short fact ("Bears sleep all winter in a cozy den.").
- **Animal groups**: "Whale! Which group is it in?" Tap 🐶 Mammal (fur), 🐦 Bird (feathers) or 🐠 Fish (fins).
  "A whale is a mammal!" **Big explorer** adds 🐢 Reptile (scales) and 🦗 Insect (six legs).

Settings: Winter ways, Animal groups or both, Little or Big explorer, and 5, 8 or 10 questions per round. A wrong
answer fades; after two misses the right one glows. On a computer, 1–5 pick an answer.

### ☁️ Cloud Makers (ages 4–6)
The water cycle, made by the child's own taps. Two games, mixed in each round:
- **Make it rain**: tap the ☀️ sun and the water floats up (evaporation), blow the cold wind and a cloud forms
  (condensation), tap the cloud three times until it's full and it rains (precipitation), then tap the sea as the
  water runs back down (collection). Each step says its real name. "Round and round it goes. That's the water cycle!"
- **What's happening?**: a picture of one step. Tap its name. A wrong pick says that name, so it is still learned.

**Big explorer** asks "Warm air or cold air?" before the rain, and cold air makes it snow. Settings: Make it rain,
What's happening? or both, Little or Big explorer, and 4, 6 or 8 in a round. On a computer, 1–3 pick an answer.

### 🐸 Animal Detectives (ages 4–6)
What makes a mammal a mammal? The child finds the clues, and the group's name comes last. Two games:
- **Meet the groups**: pick an animal picture and tap its two glowing clues. The fur ruffles, the egg hatches, the
  gill opens, a tadpole grows into a frog. Then: "Feathers and eggs. That's a bird!" Tap a clue to see it again.
- **Which group?**: "A dolphin! Which group is it in?" Tap its group; a wrong pick says that group's name. The 🔍
  plays the animal's clue ("It swims like a fish, but its baby drinks milk.").

**Little explorer** has mammals, birds and fish. **Big explorer** adds reptiles and amphibians, and lookalikes side
by side (bat and owl, dolphin and shark, eel and snake, newt and lizard). Settings: Meet the groups, Which group? or
both, how many groups to meet, and 4, 6 or 8 quiz questions. With reduced motion each clue is a still picture.

### 🌍 World Explorer (ages 3–6)
The seven continents on one fixed world map, like a wooden puzzle map with a colour for each continent. Two levels,
picked in ⚙ Settings, each with its own games. (It used to be called World Puzzle; the old address still works.)

**Little explorer (3–4): where do things come from?**
- **Meet**: tap a continent and it lifts up, says its name and one line ("Antarctica is at the bottom of the world.
  It is icy and cold."), and its animals and foods pop up.
- **Find**: "Find Africa!" A wrong tap says that continent's name and asks again; after two, the right one glows.
- **Where's it from?**: a pizza or a kangaroo waves from a little plane ("Where am I from?" / "Take me home!"). Tap
  its continent and the plane flies there: "Pizza comes from Italy, in Europe!" Two or three things per continent
  (Antarctica: the emperor penguin and the Weddell seal; polar bears live in the Arctic). Each has one right answer.
- **Puzzle**: the continents are lifted out. Tap a piece, then its place (or drag it there) until the world is whole.
- **Mix** (the default) starts with Meet, then Find and Where's it from? take turns.

**Big explorer (5–6): countries and a round Earth**
- **Countries**: tap a continent and the map zooms in: how many countries it has (Africa 54, Asia 48, Europe 44,
  North America 23, Oceania 14, South America 12, Antarctica zero) and five well-known ones as flags to tap.
  Flags are small drawings, not emoji (Windows shows flag emoji as letters).
- **Fly**: a plane flies from Toronto to Hyderabad (about 12,900 km). It arches up over Greenland and the top of
  the world beside a dashed straight line, because the Earth is round; then a little globe shows the same way is
  straight.
- **Find** and **Puzzle** as above. **Mix**: Countries, a few Finds, then Fly.

On a computer, ↑ ↓ move between the continents (west to east, Antarctica last), the flags and buttons, and Enter
picks. With reduced motion the plane jumps instead of flying and the globe doesn't turn.

### In every game
- 🔊 **Say it** repeats the question, and 💡 **Help me** highlights the right answer.
- A hint also appears by itself after 10 seconds without progress.
- **One tap answers, with one retry.** A wrong answer wobbles with a gentle "Try again!" (or "Look again!") and
  fades. A second wrong answer locks the question: the right one is shown and said ("Here it is!"). Never "wrong".
  Right on the first or second tap counts. Exploring, building, spelling and filling the basket stay free to try.
- **The victory shield** (each game has its own) appears only when every question is right. Otherwise the child
  hears "Good job! Let's practise again" and a **Practise again** button replays just the missed ones.
- Stars count the right answers, and confetti and a fanfare celebrate each one.
- Swipe left or right, or use ◀ ▶, to move between questions (on a computer the arrow keys do it too).
- **⚙ Settings are for grown-ups:** press and hold ⚙ for 2 seconds (or hold Enter/Space on it). A quick tap only
  nudges it, so a child can't restart the round by accident. One tap closes the settings.

## Our promises

These apps are made for small children, so:

- **No accounts, no ads, no tracking, no analytics.** Nothing a child does leaves the device.
- **No links out where a child can tap.** The only outside links are on grown-up pages (a game's extras page),
  and they go straight to the game's paperback on Amazon: no affiliate tag, no tracking.
- **Play log for grown-ups, on this device only.** Each finished round is counted in the browser so the
  Grown-ups corner (hold ⚙ for 2 s) can show "This week on this device". It is never sent anywhere and
  **Clear play log** wipes it.
- **Works offline.** Download it and open `index.html`; no internet needed (the rounded font is a nice-to-have).
- **No reading required.** Everything important is a picture or a sound.
- **Accessible:** big touch targets, keyboard support, screen-reader labels, readable contrast, and no motion
  for devices set to reduce motion.
- **Kind wording:** short, positive, and never punishing.

## Using it

**Online:** open https://tummala-hareesh.github.io/little-learners/ on a phone, tablet or computer.

**Offline:** download the repository (Code → Download ZIP), unzip it, and open `index.html` in a browser.

**Voices:** every game has a built-in girl voice and boy voice, recorded clips that work everywhere. In each
game's ⚙ settings you can also pick any English voice your device has.

**Grown-ups corner (home screen):** press and hold ⚙ for 2 seconds (or hold Enter/Space on it). A single tap
won't open it, so little fingers can't wander in. Inside you'll find the voice for the home screen and each
game's ages and what it teaches, plus a **💡 How to use Little Wonderhands at home** link to the welcome page
(`welcome/index.html`). Every game has a **🖨 Prints, book & crafts** link to their grown-ups page:
free one-page prints (Letter or A4, black and white), previews of the game's paperback and craft projects.

## How it's built

- **One HTML file per game, no build step, no dependencies.** HTML, CSS and JavaScript all live in the file.
- **Recorded audio in two voices.** Every spoken clip exists as `audio/<name>.wav` (girl) and
  `audio-m/<name>.wav` (boy), and the tests fail if either is missing.
- **Device voices as a fallback.** If a clip is missing or a device voice is chosen, the text is spoken with the
  browser's speech engine.
- **Relative links only**, so the same files work from disk, from a local server, and under `/little-learners/` on
  GitHub Pages.

```
index.html               Playroom home screen (the APPS table lists every game)
apps/
  shape-friends/         index.html + audio/ + audio-m/ + extras/ (grown-ups page, prints, book previews)
                         (every game has the same three folders and extras/)
  word-pictures/         index.html + audio/ + audio-m/
  number-pals/           index.html + audio/ + audio-m/
  sign-spotters/         index.html + audio/ + audio-m/
  animal-explorers/      index.html + audio/ + audio-m/
  cloud-makers/          index.html + audio/ + audio-m/
  animal-detectives/     index.html + audio/ + audio-m/
  world-explorer/        index.html + audio/ + audio-m/
hub/                     home-screen name clips (audio/, audio-m/)
welcome/index.html       welcome page for grown-ups: how to use Little Wonderhands at home
books/<id>/book.html     a game's print-on-demand book interior (not published on the site)
tests/                   Playwright tests: one folder per game, plus hub/ and site/
tools/build-site.sh      assembles exactly what gets published
tools/book.js            makes a book's print-ready PDF and its low-quality previews
tools/voices/            Kokoro clip generator (build time only, never published)
.github/workflows/       CI: tests on every PR; deploy to GitHub Pages from main
docs/images/             screenshots for this README
```

## Development

You need Node 20+ and Python 3 (for the small local web server).

```bash
npm install              # once: Playwright test runner
npx playwright install chromium
npm run serve            # http://127.0.0.1:4173/
npm test                 # all tests, desktop + phone (Pixel 7) profiles
npx playwright test tests/word-pictures      # one area
```

The tests play real rounds in a browser: right and wrong answers, hints, keyboard, swipes, settings, the
grown-ups gate, 🏠 round trips, and opening from `file://`. They also check the content: every word's phonics
add up, every shape has objects, every referenced clip exists in both voices, and every game folder is listed on
the home screen. Randomness is seeded, audio is silenced, time is simulated and the network is blocked, so
runs are repeatable.

**CI and deploy:** GitHub Actions runs the tests on every pull request and on `main`. When they pass on `main`, the
`deploy` job builds the site with `tools/build-site.sh` and publishes it to GitHub Pages. Only git-tracked files
from `index.html`, `apps/`, `hub/` and `welcome/` are published (no tests, tooling or symlinks). Pull requests never deploy.

## Adding content

Content lives in small tables at the top of each game's script, so you never need to touch the game logic.

**Shape Friends:** `SHAPES_2D` / `SHAPES_3D` list the shapes, and `OBJECTS` lists the real-world objects
(`{ k, say, e, shape }`). Every shape needs at least one object. New clips: `shape-<shape>.wav`, `obj-<k>.wav`.

**Word Pictures:** `WORDS` lists the words and emoji (`{ w, e }`, 2–6 uppercase letters), and `PHONICS[word]`
splits each word into sound groups (`[sound, letterCount]`), whose letter counts must add up to the word length.
New clips: `w-<word>.wav`, plus `ipa-<sound>.wav` for any new sound.

Every new clip needs **both** voices (same filename in `audio/` and `audio-m/`); `npm test` tells you exactly
what's missing. All games and the home screen generate their clips: `tools/voices/` turns each app's own clip list
and text into both voices with [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M), offline (see
`tools/voices/README.md`). Word Pictures' phonics sounds (`ipa-*`) are the exception: they are hand-recorded, so
regenerate that app with `--skip ipa-`.

## Off-screen extras (prints, book, crafts)

Every game gets a grown-ups page at `apps/<id>/extras/index.html`, linked from the `APPS` entry's `extras` field
(grown-ups corner only, never a tile). It has four tables:

- `PRINTS`: the game's **free one-page prints**, `extras/print-*.html`. Each is a self-contained page (same rules
  as a game) that prints on one Letter or A4 page in black and white, with a ◀ Back link and a 🖨 Print button.
  **Which prints show, and in what order, is set in one file: `hub/extras-config.js`** (a game left out shows all
  of them; a name with no print file fails the tests). Up to 6 prints, the book and up to 3 projects fit the first
  page; anything more continues on page 2, 3… (`extras/index.html?page=2`, with ◀ Back and More ▶).
- `ACTIVITIES`: **Do it together**, hands-on ideas for a child and a grown-up (time, ages, cost band, what you need,
  3 steps, 3 things to say, and a checked source where there is one). Nothing small enough to choke on. A source's
  site must be in `REFERENCE_HOSTS` in `tests/extras/rules.js`; open the page and check it before adding it.
- `BOOK`: the game's **print-on-demand paperback**, 30–60 pages. Its interior is `books/<id>/book.html`, which is
  *not* published. `node tools/book.js <id>` checks it, writes the upload-ready PDF to `books/<id>/out/`
  (git-ignored) and photographs 3–5 of its pages as tiny, PREVIEW-stamped JPEGs into `extras/peek-*.jpg`. Set
  `status: "available"`, the `isbn` and the Amazon `url` once it's on sale. The link appears on the extras page
  only, as a plain Amazon product link (no affiliate tag or tracking parameters). The site never shows a price.
- `CRAFTS`: things to build for real, each with what you need and the steps. A grown-up does any cutting.

`tests/extras/` checks all of this for every game, and fails if a game has no extras.

## Adding a new game

1. Create `apps/<id>/index.html` (copying an existing game is the quickest start), with `audio/` and `audio-m/`.
2. Keep the shared 🏠 button in its header: `<a class="home" href="../../index.html" aria-label="Home">🏠</a>`.
3. Add one entry to `APPS` in the root `index.html`:
   ```js
   { id: "<id>", href: "apps/<id>/index.html", e: "🦉", name: "Owl Counting",
     say: "Owl Counting! Count with me!", ages: "3–5", skills: "Counting to 10" }
   ```
   Use a picture emoji, never letters.
4. Make the name clip in both voices (`hub/audio/app-<id>.wav`, `hub/audio-m/app-<id>.wav`):
   `node tools/voices/manifest.js hub && tools/voices/.venv/bin/python tools/voices/make_clips.py hub`.
   Until then, add `clips: false` to the entry and the home screen speaks the name with the device voice.
5. Add its extras (see above) and the `extras` field.
6. Add tests under `tests/<id>/`, following the existing games, and run `npm test`. The home-screen tests fail if
   a game folder isn't listed, or a listed game is missing.

## Contributing

Ideas, bug reports and pull requests are welcome. Please keep to the promises above (no tracking or data
collection, works offline, no reading required) and run `npm test` before opening a PR.

## Licence

No licence has been chosen yet, so all rights are reserved by default. If you'd like to reuse this work, please
open an issue to ask.
