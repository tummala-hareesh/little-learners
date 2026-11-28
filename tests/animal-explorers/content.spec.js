// Content-table integrity, fact wording and question generation for Animal Explorers.
const { test, expect } = require("@playwright/test");
const { openApp, missingClips } = require("../helpers");
const { allClips: sharedAllClips } = require("./clips");

let C;

test.beforeEach(async ({ page }) => {
  await openApp(page, "animal-explorers");
  C = await page.evaluate(() => ({ WAYS, GROUPS, ANIMALS, FACTS, PRAISE, PHRASES, DEVICE_PHRASES, CLIPS_RECORDED }));
});

/** Every clip name the game can play, derived from the content tables (shared with tools/voices). */
const allClips = () => sharedAllClips(C);

test("winter ways are sleep, trip and stay, in that order, each with a label and a spoken line", () => {
  expect(C.WAYS.map((w) => w.k)).toEqual(["sleep", "trip", "stay"]);
  for (const w of C.WAYS) {
    expect(w.e, w.k).toBeTruthy();
    expect(w.say, w.k).toMatch(/^[A-Z][a-z]+$/);
    expect(w.label, w.k).toBeTruthy();
    expect(w.line, w.k).toMatch(/[.!]$/);
  }
  // the real words are taught alongside the kid words
  expect(C.WAYS.find((w) => w.k === "sleep").line).toMatch(/hibernat/);
  expect(C.WAYS.find((w) => w.k === "trip").line).toMatch(/migrat/);
});

test("Little explorer has mammal, bird and fish; Big explorer adds more; every button has a cue and a sample", () => {
  expect(C.GROUPS.filter((g) => !g.big).map((g) => g.k)).toEqual(["mammal", "bird", "fish"]);
  expect(C.GROUPS.filter((g) => g.big).length).toBeGreaterThan(0);
  const animalEmoji = C.ANIMALS.map((a) => a.e);
  for (const g of C.GROUPS) {
    expect(g.k).toMatch(/^[a-z]+$/);
    expect(g.cue, g.k).toMatch(/^[A-Z][a-z ]+$/);
    expect(animalEmoji, `${g.k} sample ${g.e} must not be a question animal`).not.toContain(g.e);
  }
});

test("animals have unique keys, a name, an emoji, and a known group and way", () => {
  const keys = C.ANIMALS.map((a) => a.k);
  expect(new Set(keys).size).toBe(keys.length);
  const groups = C.GROUPS.map((g) => g.k), ways = C.WAYS.map((w) => w.k);
  for (const a of C.ANIMALS) {
    expect(a.k, JSON.stringify(a)).toMatch(/^[a-z-]+$/);
    expect(a.say, a.k).toMatch(/^[a-z ]+$/);
    expect(a.e, a.k).toBeTruthy();
    expect(a.e, a.k).not.toMatch(/[A-Za-z0-9]/);
    if (a.group !== null) expect(groups, a.k).toContain(a.group);
    if (a.way !== undefined) expect(ways, a.k).toContain(a.way);
    expect(a.group !== null || a.way !== undefined, `${a.k} is in neither game`).toBe(true);
  }
  // emoji from Unicode ≤ 13 so older phones show them (no 🪿 goose, 🫎 moose, 🪼 jellyfish…)
  const newer = /[\u{1FAB7}-\u{1FAFF}\u{1F9AC}-\u{1F9AF}\u{1F6DD}-\u{1F6DF}]/u;
  for (const a of C.ANIMALS) expect(newer.test(a.e), `${a.k} ${a.e}`).toBe(false);
});

test("every winter way and every group has at least three animals", () => {
  for (const w of C.WAYS) expect(C.ANIMALS.filter((a) => a.way === w.k).length, w.k).toBeGreaterThanOrEqual(3);
  for (const g of C.GROUPS) expect(C.ANIMALS.filter((a) => a.group === g.k).length, g.k).toBeGreaterThanOrEqual(3);
});

test("every Winter ways animal has exactly one short fact, and nothing else does", () => {
  const winter = C.ANIMALS.filter((a) => a.way).map((a) => a.k).sort();
  expect(Object.keys(C.FACTS).sort()).toEqual(winter);
  for (const [k, f] of Object.entries(C.FACTS)) {
    expect(f, k).toMatch(/^[A-Z].*[.!]$/);
    expect(f.split(" ").length, k).toBeLessThanOrEqual(10);
  }
});

// Animals with mixed answers would teach something untrue half the time.
test("no animal with a mixed winter answer is in Winter ways", () => {
  for (const a of C.ANIMALS.filter((x) => x.way)) expect(a.k).not.toMatch(/turtle|tortoise|squirrel|chipmunk/);
});

test("five praise lines, one per p-<i> clip; copy is never punitive", async ({ page }) => {
  expect(C.PRAISE.length).toBe(5);
  const lines = await page.evaluate((names) => names.map((n) => clipText(n)), allClips());
  for (const t of lines) expect(t).not.toMatch(/\bwrong\b|\bno\b|\bbad\b/i);
});

test("every clip has text for the device voices", async ({ page }) => {
  const empty = await page.evaluate((names) => names.filter((n) => !clipText(n)), allClips());
  expect(empty).toEqual([]);
  const texts = await page.evaluate(() => [clipText("a-butterfly"), clipText("grp-mammal"), clipText("way-sleep"), clipText("fact-bear")]);
  expect(texts).toEqual(["monarch butterfly", "mammal", "Sleep! That's called hibernating.", "Bears sleep all winter in a cozy den."]);
});

// Recorded clips are the product; until both voices are recorded the built-in voices use the device
// voice. CLIPS_RECORDED must say which: true needs every clip, and a full set means flip it to true.
test("clips exist in both voices, or CLIPS_RECORDED says they aren't recorded yet", () => {
  const missing = missingClips("animal-explorers", allClips());
  if (C.CLIPS_RECORDED) expect(missing).toEqual([]);
  else expect(missing.length, "every clip exists: set CLIPS_RECORDED = true").toBeGreaterThan(0);
});

test("every clip the game can ask for is in the content tables", async ({ page }) => {
  const asked = await page.evaluate(() => {
    const out = new Set(["great", "try-again"]);
    for (const animal of ANIMALS) {
      const qs = [];
      if (animal.way) qs.push({ type: "winter", animal });
      if (animal.group) qs.push({ type: "groups", animal });
      for (const q of qs) [...promptClips(q), ...answerClips(q)].forEach((c) => out.add(c));
    }
    PRAISE.forEach((_, i) => out.add(`p-${i}`));
    return [...out];
  });
  const known = new Set(allClips());
  expect(asked.filter((c) => !known.has(c))).toEqual([]);
});

test("generated rounds are always answerable, for every mode, level and size", async ({ page }) => {
  const problems = await page.evaluate(() => {
    const out = [];
    for (const lv of ["little", "big"]) {
      for (const m of ["winter", "groups", "both"]) {
        for (const size of [5, 8, 10]) {
          const seen = new Set();
          for (let r = 0; r < 60; r++) {
            mode = m; level = lv;
            const d = makeDeck(size);
            if (d.length !== size) out.push(`${m}/${size}: ${d.length} questions`);
            const ks = d.map((q) => q.animal.k);
            if (new Set(ks).size !== ks.length) out.push(`${lv}/${m}/${size}: repeated animal`);
            for (const q of d) {
              seen.add(q.type);
              if (m !== "both" && q.type !== m) out.push(`${m}: wrong type`);
              if (!choiceKeys(q).includes(answerOf(q))) out.push(`${q.animal.k}: answer not offered`);
              if (q.type === "groups" && lv === "little" && GROUPS.find((g) => g.k === q.animal.group).big) out.push(`${q.animal.k}: big group in little`);
            }
          }
          if (m === "both" && size === 10 && seen.size !== 2) out.push(`both: only ${[...seen]}`);
        }
      }
    }
    level = "little";
    return [...new Set(out)].slice(0, 20);
  });
  expect(problems).toEqual([]);
});

test("the group line uses the right articles (An owl is a bird, An ant is an insect)", async ({ page }) => {
  const lines = await page.evaluate(() =>
    ANIMALS.filter((a) => a.group).map((a) => [a, answerText({ type: "groups", animal: a }), answerClips({ type: "groups", animal: a })]));
  for (const [a, line, clips] of lines) {
    const art = (w) => (/^[aeiou]/.test(w) ? "an" : "a");
    const A = art(a.say) === "an" ? "An" : "A";
    expect(line).toBe(`${A} ${a.say} is ${art(a.group)} ${a.group}!`);
    expect(clips[1]).toBe(art(a.group) === "an" ? "is-an" : "is-a");
  }
  expect(lines.find(([a]) => a.k === "owl")[1]).toBe("An owl is a bird!");
  expect(lines.find(([a]) => a.k === "ant")[1]).toBe("An ant is an insect!");
});
