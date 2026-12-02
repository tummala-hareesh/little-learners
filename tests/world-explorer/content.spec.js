// Content-table integrity for World Explorer: continents, Level 1 foods and animals (one right home each),
// Level 2 country counts, top-5 countries and their flags, the Toronto → Hyderabad flight, grammar and rounds.
const { test, expect } = require("@playwright/test");
const { openApp, missingClips } = require("../helpers");
const { allClips: sharedAllClips } = require("./clips");

let C;

test.beforeEach(async ({ page }) => {
  await openApp(page, "world-explorer");
  C = await page.evaluate(() => ({ CONTINENTS, ITEMS, TOP, FLAGS, FLIGHT, MODES, PRAISE, PHRASES, DEVICE_PHRASES, CLIPS_RECORDED }));
});

/** Every clip name the game can play, derived from the content tables (shared with tools/voices). */
const allClips = () => sharedAllClips(C);
const KS = ["north-america", "south-america", "europe", "africa", "asia", "australia", "antarctica"];

/** Distance (in degrees) from a point to a continent's nearest outline edge; 0 inside it. */
function distTo(c, [x, y]) {
  let best = Infinity;
  for (const poly of c.shape) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
      const dx = xj - xi, dy = yj - yi;
      const t = Math.max(0, Math.min(1, ((x - xi) * dx + (y - yi) * dy) / (dx * dx + dy * dy || 1)));
      best = Math.min(best, Math.hypot(x - (xi + t * dx), y - (yi + t * dy)));
    }
    if (inside) return 0;
  }
  return best;
}
/** The continent nearest to a [lon, lat] point. */
const nearest = (p) => C.CONTINENTS.map((c) => [c.k, distTo(c, p)]).sort((a, b) => a[1] - b[1])[0][0];
/** Map units (400 × 200) back to [lon, lat]. */
const unproject = ([x, y]) => [x * 0.9 - 180, 90 - y * 0.9];

test("seven continents, west to east with Antarctica last, each with name, line, colour, outline and tap area", () => {
  expect(C.CONTINENTS.map((c) => c.k)).toEqual(KS);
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

// Correctness trap 1: "Where is it from?" must have exactly one right answer.
test("Level 1: 2–3 things per continent, each from exactly one continent, and the list is the agreed one", () => {
  expect(C.ITEMS.map((a) => [a.k, a.home, a.kind])).toEqual([
    ["bison", "north-america", "animal"], ["popcorn", "north-america", "food"], ["pancakes", "north-america", "food"],
    ["llama", "south-america", "animal"], ["potato", "south-america", "food"], ["pineapple", "south-america", "food"],
    ["pizza", "europe", "food"], ["pasta", "europe", "food"], ["croissant", "europe", "food"],
    ["giraffe", "africa", "animal"], ["zebra", "africa", "animal"], ["watermelon", "africa", "food"],
    ["panda", "asia", "animal"], ["sushi", "asia", "food"], ["noodles", "asia", "food"],
    ["kangaroo", "australia", "animal"], ["koala", "australia", "animal"],
    ["emperor-penguin", "antarctica", "animal"], ["weddell-seal", "antarctica", "animal"],
  ]);
  for (const k of KS) {
    const n = C.ITEMS.filter((a) => a.home === k).length;
    expect(n >= 2 && n <= 3, `${k}: ${n} things`).toBe(true);
  }
  for (const a of C.ITEMS) {
    expect(KS, a.k).toContain(a.home);
    expect(a.e, a.k).not.toMatch(/[A-Za-z0-9]/);
  }
  // Animals of two or more continents must never be added. Polar bears live in the Arctic, never Antarctica;
  // "seal" alone could be any sea, so Antarctica's is the Weddell seal (and said so).
  const ambiguous = /^(elephant|lion|polar|penguin|seal|sloth|tiger|bear|wolf|camel|monkey|deer|fox)/;
  for (const a of C.ITEMS) expect(a.k, a.k).not.toMatch(ambiguous);
  expect(C.ITEMS.find((a) => a.k === "weddell-seal").call).toBe("A Weddell seal!");
  expect(C.ITEMS.find((a) => a.k === "emperor-penguin").call).toBe("An emperor penguin!");
});

test("Level 1: every thing stands on its own continent on the map, and no two cover each other", () => {
  for (const a of C.ITEMS) {
    expect(a.at[0] >= 0 && a.at[0] <= 400 && a.at[1] >= 0 && a.at[1] <= 200, a.k).toBe(true);
    expect(nearest(unproject(a.at)), a.k).toBe(a.home);
  }
  C.ITEMS.forEach((a, i) => C.ITEMS.slice(i + 1).forEach((b) => {
    expect(Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]), `${a.k} / ${b.k}`).toBeGreaterThanOrEqual(14);
  }));
});

test("grammar: what each thing says, and where it's from, ending with its continent", async ({ page }) => {
  const t = await page.evaluate(() => Object.fromEntries(
    ITEMS.flatMap((a) => [[`a-${a.k}`, clipText(`a-${a.k}`)], [`home-${a.k}`, clipText(`home-${a.k}`)]])));
  expect(t["a-giraffe"]).toBe("A giraffe!");
  expect(t["a-bison"]).toBe("An American bison!");
  expect(t["a-pizza"]).toBe("Pizza!");
  expect(t["home-pizza"]).toBe("Pizza comes from Italy, in Europe!");
  expect(t["home-pancakes"]).toBe("Maple syrup comes from Canada, in North America!");
  expect(t["home-kangaroo"]).toBe("Kangaroos live in Australia!");
  expect(t["home-weddell-seal"]).toBe("Weddell seals live in Antarctica!");
  for (const a of C.ITEMS) {
    const call = t[`a-${a.k}`], from = t[`home-${a.k}`];
    expect(call, a.k).toMatch(/^[A-Z].*!$/);
    if (/^An? /.test(call)) expect(call, a.k).toMatch(/^(A [^aeiou]|An [aeiou])/i);
    const home = C.CONTINENTS.find((c) => c.k === a.home).name;
    expect(from.endsWith(` ${home}!`), `${a.k}: ${from}`).toBe(true);
    expect(from.split(" ").length, a.k).toBeLessThanOrEqual(14);
    if (a.kind === "animal") expect(from, a.k).toMatch(/ live in /);
  }
});

test("Level 2: how many countries each continent has (Oceania for Australia's), and Antarctica has none", async ({ page }) => {
  expect(Object.fromEntries(C.CONTINENTS.map((c) => [c.k, c.count]))).toEqual({
    "north-america": 23, "south-america": 12, europe: 44, africa: 54, asia: 48, australia: 14, antarctica: 0,
  });
  const lines = await page.evaluate(() => CONTINENTS.map((c) => clipText(`n-${c.k}`)));
  expect(lines).toEqual([
    "North America has 23 countries!", "South America has 12 countries!", "Europe has 44 countries!",
    "Africa has 54 countries!", "Asia has 48 countries!",
    "Australia and the islands near it are called Oceania. Oceania has 14 countries!",
    "Antarctica has zero countries! Only scientists live there, and they take turns.",
  ]);
});

test("Level 2: five well-known countries per continent, each on its own continent, with a drawn flag", async ({ page }) => {
  expect(Object.fromEntries(KS.map((k) => [k, C.TOP.filter((t) => t.home === k).map((t) => t.name)]))).toEqual({
    "north-america": ["Canada", "United States", "Mexico", "Cuba", "Jamaica"],
    "south-america": ["Brazil", "Argentina", "Peru", "Chile", "Colombia"],
    europe: ["United Kingdom", "France", "Italy", "Spain", "Germany"],
    africa: ["Egypt", "Kenya", "South Africa", "Nigeria", "Morocco"],
    asia: ["India", "China", "Japan", "South Korea", "Thailand"],
    australia: ["Australia", "New Zealand", "Fiji", "Papua New Guinea", "Solomon Islands"],
    antarctica: [],
  });
  // Russia and Turkey are in both Europe and Asia: never a "which continent?" answer.
  expect(C.TOP.some((t) => /Russia|Turkey/.test(t.name))).toBe(false);
  for (const t of C.TOP) {
    expect(t.k, t.name).toMatch(/^[a-z]{2}$/);
    expect(nearest(t.at), t.name).toBe(t.home);
    expect(C.FLAGS[t.k], t.name).toBeTruthy();
  }
  // Every flag is a small drawing (no emoji: Windows shows flag emoji as two letters).
  const bad = await page.evaluate(() => Object.entries(FLAGS).filter(([k, svg]) => {
    const doc = new DOMParser().parseFromString(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 20">${svg}</svg>`, "image/svg+xml");
    return doc.querySelector("parsererror") || !doc.documentElement.children.length || /[\u{1F1E6}-\u{1F1FF}]/u.test(svg);
  }).map(([k]) => k));
  expect(bad).toEqual([]);
});

test("the flight: Toronto to Hyderabad on the great circle, over the far north, straight on a globe", async ({ page }) => {
  expect(C.FLIGHT.from.name).toBe("Toronto");
  expect(C.FLIGHT.to.name).toBe("Hyderabad");
  expect(nearest(C.FLIGHT.from.at)).toBe("north-america");
  expect(nearest(C.FLIGHT.to.at)).toBe("asia");
  const r = await page.evaluate(() => {
    const path = greatCircle(FLIGHT.from.at, FLIGHT.to.at, 60);
    const mid = path[30];
    const flat = path.map((p) => globeXY(p, mid, 1));
    // How far the globe points stray from the straight line between the ends.
    const [a, b] = [flat[0], flat[flat.length - 1]];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const off = Math.max(...flat.map((p) => Math.abs((b.x - a.x) * (a.y - p.y) - (a.x - p.x) * (b.y - a.y)) / len));
    return { path, maxLat: Math.max(...path.map((p) => p[1])), off, km: flightKm(), seen: flat.every((p) => p.seen) };
  });
  expect(r.path[0]).toEqual(C.FLIGHT.from.at);
  expect(r.path[60].map((n) => Math.round(n * 100) / 100)).toEqual(C.FLIGHT.to.at);
  expect(r.maxLat).toBeGreaterThan(70);
  expect(r.maxLat).toBeLessThan(76);
  // It passes over Greenland, the top of Norway and Russia: north of 60° from 55°W to 50°E.
  for (const [lon, lat] of r.path) if (lon > -55 && lon < 50) expect(lat, `${lon}`).toBeGreaterThan(60);
  expect(Math.abs(r.km - 12900)).toBeLessThan(200);
  expect(r.off).toBeLessThan(1e-9);
  expect(r.seen).toBe(true);
});

test("US spelling; 'Oceania' only where Level 2 explains it", () => {
  const text = JSON.stringify([C.CONTINENTS.map((c) => [c.name, c.line]), C.PHRASES, C.PRAISE, C.ITEMS]);
  expect(text).not.toMatch(/colour|Oceania/i);
});

test("each level has its own games", () => {
  expect(C.MODES).toEqual({
    little: ["meet", "find", "home", "puzzle", "mix"],
    big: ["countries", "fly", "find", "puzzle", "mix"],
  });
});

test("five praise lines, one per p-<i> clip; copy is never punitive", async ({ page }) => {
  expect(C.PRAISE.length).toBe(5);
  const lines = await page.evaluate((names) => names.map((n) => clipText(n)), allClips());
  for (const t of lines) expect(t).not.toMatch(/\bwrong\b|\bno\b|\bbad\b/i);
});

test("every clip has text for the device voices", async ({ page }) => {
  const empty = await page.evaluate((names) => names.filter((n) => !clipText(n)), allClips());
  expect(empty).toEqual([]);
  const texts = await page.evaluate(() => [clipText("c-africa"), clipText("meet-antarctica"), clipText("take-me-home"), clipText("p-1"), clipText("ctry-ke")]);
  expect(texts).toEqual(["Africa!", "Antarctica is at the bottom of the world. It is icy and cold.", "Take me home!", "You found it!", "Kenya!"]);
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
    const out = new Set(["great", "try-again", "pick-piece", "met-all", "seen-all", "station", "fly-curve", "fly-why", "fly-globe"]);
    for (const lv of ["little", "big"]) {
      level = lv;
      for (const m of MODES[lv]) {
        mode = m;
        for (const q of makeDeck()) {
          const st = freshState();
          promptClips(q, st).forEach((c) => out.add(c));
          st.solved = true;
          promptClips(q, st).forEach((c) => out.add(c));
          if (q.type === "home") out.add(`home-${q.a}`);
        }
      }
    }
    for (const c of CONTINENTS) { out.add(`c-${c.k}`); out.add(`meet-${c.k}`); out.add(`n-${c.k}`); }
    TOP.forEach((t) => out.add(`ctry-${t.k}`));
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
      for (const m of MODES[lv]) {
        for (const size of [4, 6, 8]) {
          for (let r = 0; r < 30; r++) {
            mode = m; level = lv; roundSize = size;
            const d = makeDeck();
            const types = d.map((q) => q.type);
            const want = { meet: 1, puzzle: 1, countries: 1, fly: 1, find: size, home: size,
              mix: lv === "little" ? 1 + size : 2 + size / 2 }[m];
            if (d.length !== want) out.push(`${lv}/${m}/${size}: ${d.length} items`);
            if (m === "mix" && lv === "little") {
              if (types[0] !== "meet") out.push("little mix: meet comes first");
              if (types.some((t) => !["meet", "find", "home"].includes(t))) out.push(`little mix: ${types}`);
            }
            if (m === "mix" && lv === "big") {
              if (types[0] !== "countries" || types[types.length - 1] !== "fly") out.push(`big mix: ${types}`);
              if (types.slice(1, -1).some((t) => t !== "find")) out.push(`big mix: ${types}`);
            }
            const finds = d.filter((q) => q.type === "find").map((q) => q.k);
            const homes = d.filter((q) => q.type === "home").map((q) => q.a);
            for (const a of homes) if (!ITEMS.some((x) => x.k === a)) out.push(`unknown thing ${a}`);
            for (const list of [finds, homes]) {
              for (let i = 1; i < list.length; i++) if (list[i] === list[i - 1]) out.push(`${m}: same twice in a row`);
            }
            if (m === "find" && new Set(finds.slice(0, Math.min(size, 7))).size !== Math.min(size, 7)) out.push(`${lv}/${size}: find repeats before the pool is done`);
          }
        }
      }
    }
    mode = "mix"; level = "little"; roundSize = 4;
    return [...new Set(out)].slice(0, 20);
  });
  expect(problems).toEqual([]);
});
