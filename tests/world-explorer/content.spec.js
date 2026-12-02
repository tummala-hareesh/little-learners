// Content-table integrity, the one-home animal rule, grammar and round generation for World Explorer.
const { test, expect } = require("@playwright/test");
const { openApp, missingClips } = require("../helpers");
const { allClips: sharedAllClips } = require("./clips");

let C;

test.beforeEach(async ({ page }) => {
  await openApp(page, "world-explorer");
  C = await page.evaluate(() => ({ CONTINENTS, ANIMALS, LITTLE, PRAISE, PHRASES, DEVICE_PHRASES, CLIPS_RECORDED }));
});

/** Every clip name the game can play, derived from the content tables (shared with tools/voices). */
const allClips = () => sharedAllClips(C);

test("seven continents, west to east with Antarctica last, each with name, line, colour, outline and tap area", () => {
  expect(C.CONTINENTS.map((c) => c.k)).toEqual(
    ["north-america", "south-america", "europe", "africa", "asia", "australia", "antarctica"]);
  expect(C.CONTINENTS.map((c) => c.name)).toEqual(
    ["North America", "South America", "Europe", "Africa", "Asia", "Australia", "Antarctica"]);
  for (const c of C.CONTINENTS) {
    expect(c.line, c.k).toMatch(new RegExp(`^${c.name} .*[.!]$`));
    expect(c.line.split(" ").length, c.k).toBeLessThanOrEqual(14);
    expect(c.fill, c.k).toMatch(/^#[0-9a-f]{6}$/i);
    expect(c.shape.length, c.k).toBeGreaterThan(0);
    for (const poly of c.shape) {
      expect(poly.length, c.k).toBeGreaterThanOrEqual(3);
      for (const [lon, lat] of poly) {
        expect(lon >= -180 && lon <= 180 && lat >= -90 && lat <= 90, `${c.k} ${lon},${lat}`).toBe(true);
      }
    }
    expect(c.hit.length, c.k).toBe(4);
  }
  // The Montessori puzzle-map colours, all different (colour is a memory aid, never the only clue).
  expect(new Set(C.CONTINENTS.map((c) => c.fill)).size).toBe(7);
  expect(C.LITTLE).toEqual(["north-america", "africa", "asia", "antarctica"]);
});

// Places on the one fixed map: rough checks that each outline sits where the continent really is.
test("each outline is in the right place on the map", () => {
  const box = (k) => {
    const pts = C.CONTINENTS.find((c) => c.k === k).shape[0];
    const lons = pts.map((p) => p[0]), lats = pts.map((p) => p[1]);
    return { w: Math.min(...lons), e: Math.max(...lons), s: Math.min(...lats), n: Math.max(...lats) };
  };
  expect(box("north-america").e).toBeLessThan(-50);
  expect(box("south-america").n).toBeLessThan(15);
  expect(box("south-america").s).toBeLessThan(-50);
  expect(box("europe").s).toBeGreaterThan(30);
  expect(box("africa").n).toBeLessThan(40);
  expect(box("africa").s).toBeLessThan(-30);
  expect(box("asia").e).toBeGreaterThan(170);
  expect(box("australia").s).toBeLessThan(-35);
  expect(box("antarctica").n).toBeLessThan(-60);
});

// Correctness trap 1: "Where does it live?" must have exactly one right answer.
test("every animal lives on exactly one continent, and the list is the grown-up reviewed one", () => {
  const ks = C.CONTINENTS.map((c) => c.k);
  expect(C.ANIMALS.map((a) => [a.k, a.home])).toEqual([
    ["giraffe", "africa"], ["zebra", "africa"], ["kangaroo", "australia"], ["koala", "australia"],
    ["panda", "asia"], ["llama", "south-america"], ["emperor-penguin", "antarctica"], ["bison", "north-america"],
  ]);
  for (const a of C.ANIMALS) {
    expect(typeof a.home, a.k).toBe("string");
    expect(ks, a.k).toContain(a.home);
    expect(a.e, a.k).not.toMatch(/[A-Za-z0-9]/);
  }
  // Animals that live on two or more continents must never be added.
  const ambiguous = /^(elephant|lion|polar|penguin|sloth|tiger|bear|wolf|camel|monkey|deer|fox)/;
  for (const a of C.ANIMALS) expect(a.k, a.k).not.toMatch(ambiguous);
  // The penguin is the emperor penguin (only in Antarctica), and said so.
  expect(C.ANIMALS.find((a) => a.k === "emperor-penguin").say).toBe("emperor penguin");
  expect(C.ANIMALS.find((a) => a.k === "bison").say).toBe("American bison");
});

test("grammar: a/an and plural lines are right", async ({ page }) => {
  const t = await page.evaluate(() => Object.fromEntries(
    ANIMALS.flatMap((a) => [[`a-${a.k}`, clipText(`a-${a.k}`)], [`home-${a.k}`, clipText(`home-${a.k}`)]])));
  expect(t["a-giraffe"]).toBe("A giraffe!");
  expect(t["a-emperor-penguin"]).toBe("An emperor penguin!");
  expect(t["a-bison"]).toBe("An American bison!");
  expect(t["home-kangaroo"]).toBe("Kangaroos live in Australia!");
  expect(t["home-emperor-penguin"]).toBe("Emperor penguins live in Antarctica!");
  expect(t["home-bison"]).toBe("American bison live in North America!");
  for (const [k, v] of Object.entries(t)) {
    if (k.startsWith("a-")) expect(v, k).toMatch(/^(A [^aeiou]|An [aeiou])/i);
    else expect(v, k).toMatch(/^[A-Z][a-z ]+ live in [A-Z][a-z]+( [A-Z][a-z]+)?!$/i);
  }
});

test("US spelling and the agreed name 'Australia' (not 'Oceania')", () => {
  const text = JSON.stringify([C.CONTINENTS.map((c) => [c.name, c.line]), C.PHRASES, C.PRAISE]);
  expect(text).not.toMatch(/colour|Oceania/i);
});

test("five praise lines, one per p-<i> clip; copy is never punitive", async ({ page }) => {
  expect(C.PRAISE.length).toBe(5);
  const lines = await page.evaluate((names) => names.map((n) => clipText(n)), allClips());
  for (const t of lines) expect(t).not.toMatch(/\bwrong\b|\bno\b|\bbad\b/i);
});

test("every clip has text for the device voices", async ({ page }) => {
  const empty = await page.evaluate((names) => names.filter((n) => !clipText(n)), allClips());
  expect(empty).toEqual([]);
  const texts = await page.evaluate(() => [clipText("c-africa"), clipText("meet-antarctica"), clipText("take-me-home"), clipText("p-1")]);
  expect(texts).toEqual(["Africa!", "Antarctica is at the bottom of the world. It is icy and cold.", "Take me home!", "You found it!"]);
});

// Recorded clips are the product; until both voices are recorded the built-in voices use the device
// voice. CLIPS_RECORDED must say which: true needs every clip, and a full set means flip it to true.
test("clips exist in both voices, or CLIPS_RECORDED says they aren't recorded yet", () => {
  const missing = missingClips("world-explorer", allClips());
  if (C.CLIPS_RECORDED) expect(missing).toEqual([]);
  else expect(missing.length, "every clip exists: set CLIPS_RECORDED = true").toBeGreaterThan(0);
});

test("every clip the game can ask for is in the content tables", async ({ page }) => {
  const asked = await page.evaluate(() => {
    const out = new Set(["great", "try-again", "pick-piece"]);
    for (const lv of ["little", "big"]) {
      level = lv;
      for (const m of ["meet", "find", "home", "puzzle", "mix"]) {
        mode = m;
        for (const q of makeDeck()) {
          const st = freshState();
          promptClips(q, st).forEach((c) => out.add(c));
          st.solved = true;
          promptClips(q, st).forEach((c) => out.add(c));
          if (q.type === "home") out.add(`home-${q.a}`);
        }
      }
      for (const c of CONTINENTS) { out.add(`c-${c.k}`); out.add(`meet-${c.k}`); }
    }
    level = "little"; mode = "mix";
    PRAISE.forEach((_, i) => out.add(`p-${i}`));
    return [...out];
  });
  const known = new Set(allClips());
  expect(asked.filter((c) => !known.has(c))).toEqual([]);
});

test("generated rounds fit the mode and level, and cover the pool before repeating", async ({ page }) => {
  const problems = await page.evaluate(() => {
    const out = [];
    for (const lv of ["little", "big"]) {
      for (const m of ["meet", "find", "home", "puzzle", "mix"]) {
        for (const size of [4, 6, 8]) {
          for (let r = 0; r < 30; r++) {
            mode = m; level = lv; roundSize = size;
            const d = makeDeck();
            const p = pool(), ap = animalPool();
            const want = { meet: 1, puzzle: 1, find: size, home: size, mix: 1 + size }[m];
            if (d.length !== want) out.push(`${lv}/${m}/${size}: ${d.length} items`);
            if (m === "mix" && d[0].type !== "meet") out.push("mix: meet comes first");
            const finds = d.filter((q) => q.type === "find").map((q) => q.k);
            const homes = d.filter((q) => q.type === "home").map((q) => q.a);
            for (const k of finds) if (!p.includes(k)) out.push(`${lv}: find ${k} not in level`);
            for (const a of homes) if (!ap.includes(a)) out.push(`${lv}: animal ${a} not in level`);
            for (const list of [finds, homes]) {
              for (let i = 1; i < list.length; i++) if (list[i] === list[i - 1]) out.push(`${m}: same twice in a row`);
            }
            if (m === "find" && new Set(finds.slice(0, Math.min(size, p.length))).size !== Math.min(size, p.length)) out.push(`${lv}/${size}: find repeats before the pool is done`);
          }
        }
      }
    }
    mode = "mix"; level = "little"; roundSize = 4;
    return [...new Set(out)].slice(0, 20);
  });
  expect(problems).toEqual([]);
});

test("Little explorer animals all live on Little explorer continents (Europe has none at all)", async ({ page }) => {
  const r = await page.evaluate(() => { level = "little"; const a = animalPool(); level = "big"; const b = animalPool(); level = "little"; return [a, b]; });
  expect(r[0].sort()).toEqual(["bison", "emperor-penguin", "giraffe", "panda", "zebra"]);
  expect(r[1].length).toBe(8);
  expect(C.ANIMALS.some((a) => a.home === "europe")).toBe(false);
});
