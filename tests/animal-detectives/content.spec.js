// Content-table integrity, the science wording and round generation for Animal Detectives.
const { test, expect } = require("@playwright/test");
const { openApp, missingClips } = require("../helpers");
const { allClips: sharedAllClips } = require("./clips");

let C;

test.beforeEach(async ({ page }) => {
  await openApp(page, "animal-detectives");
  C = await page.evaluate(() => ({ GROUPS, ANIMALS, CHANGES, PRAISE, PHRASES, DEVICE_PHRASES, CLIPS_RECORDED }));
});

/** Every clip name the game can play, derived from the content tables (shared with tools/voices). */
const allClips = () => sharedAllClips(C);

test("five groups, two clue beats each, and the name only comes after the clues", () => {
  expect(C.GROUPS.map((g) => g.k)).toEqual(["mammal", "bird", "fish", "reptile", "amphibian"]);
  expect(C.GROUPS.filter((g) => !g.big).map((g) => g.k)).toEqual(["mammal", "bird", "fish"]);
  const beats = C.GROUPS.flatMap((g) => g.beats);
  expect(new Set(beats.map((b) => b.k)).size).toBe(10);
  expect(new Set(beats.map((b) => b.target)).size).toBe(10);
  for (const g of C.GROUPS) {
    expect(g.beats.length, g.k).toBe(2);
    expect(g.name.toLowerCase()).toBe(g.k);
    expect(g.is).toMatch(new RegExp(`That's an? ${g.k}!$`));
    expect(g.is).toContain(/^[aeiou]/.test(g.k) ? `an ${g.k}` : `a ${g.k}`);
    expect(g.pic).not.toMatch(new RegExp(g.k === "fish" ? "mammal" : g.k, "i")); // the picker doesn't give it away
    for (const b of g.beats) {
      expect(b.line, b.k).toMatch(/^[A-Z].*\.$/);
      expect(b.line.split(" ").length, b.k).toBeLessThanOrEqual(12);
      expect(b.tap, b.k).toMatch(/^Tap the .*!$/);
      expect(b.seen, b.k).toBeTruthy();
    }
  }
  const change = beats.find((b) => b.steps);
  expect(change.k).toBe("change");
  expect(C.CHANGES.length).toBe(change.steps + 1);
});

test("every animal has a group, a clue and one picture (a safe emoji or a drawing); four per group", async ({ page }) => {
  expect(new Set(C.ANIMALS.map((a) => a.k)).size).toBe(C.ANIMALS.length);
  for (const g of C.GROUPS) expect(C.ANIMALS.filter((a) => a.group === g.k).length, g.k).toBe(4);
  for (const a of C.ANIMALS) {
    expect(a.clue, a.k).toMatch(/^It.*\.$/);
    expect(a.clue, `${a.k}: the clue doesn't say the group`).not.toMatch(/mammal|\bbirds?\b|reptile|amphibian|is a fish/i);
    expect(Boolean(a.e) !== Boolean(a.art), a.k).toBe(true);
    if (a.e) expect(a.e, a.k).not.toMatch(/[A-Za-z0-9]/);
    else expect(await page.locator(`symbol#${a.art}`).count(), a.art).toBe(1);
  }
  for (const g of C.GROUPS) expect(await page.locator(`symbol#cue-${g.k}`).count(), g.k).toBe(1);
});

test("every lookalike pair is mutual and crosses groups", () => {
  const pairs = C.ANIMALS.filter((a) => a.like);
  expect(pairs.length).toBe(8);
  for (const a of pairs) {
    const b = C.ANIMALS.find((x) => x.k === a.like);
    expect(b && b.like, a.k).toBe(a.k);
    expect(b.group, `${a.k}/${b.k}`).not.toBe(a.group);
  }
});

test("the science is right: no 'birds fly', 'fish have scales', 'all reptiles', 'cold-blooded'", () => {
  const all = [...C.GROUPS.flatMap((g) => [g.is, ...g.beats.map((b) => b.line)]), ...C.ANIMALS.map((a) => a.clue)].join(" ");
  expect(all).not.toMatch(/birds (can )?fly|fish have scales|all reptiles|cold.blooded|vertebrate|not hatched/i);
  const clue = (k) => C.ANIMALS.find((a) => a.k === k).clue;
  for (const a of C.ANIMALS) {
    if (a.group === "mammal") expect(a.clue, a.k).toMatch(/milk/);
    if (a.group === "bird") expect(a.clue, a.k).toMatch(/feathers/);
    if (a.group === "fish") expect(a.clue, a.k).toMatch(/gills/);
    if (a.group === "reptile") expect(a.clue, a.k).toMatch(/scaly/);
    if (a.group === "amphibian") expect(a.clue, a.k).toMatch(/damp|tadpole/);
  }
  expect(clue("dolphin")).not.toMatch(/fur|hair/);
  expect(clue("toad")).not.toMatch(/smooth/); // toad skin is bumpy
  expect(C.GROUPS.find((g) => g.k === "reptile").beats[1].line).toMatch(/^Most/);
  expect(C.GROUPS.find((g) => g.k === "amphibian").beats[1].line).toMatch(/^Most/);
});

test("five praise lines, one per p-<i> clip; copy is never punitive", async ({ page }) => {
  expect(C.PRAISE.length).toBe(5);
  const lines = await page.evaluate((names) => names.map((n) => clipText(n)), allClips());
  for (const t of lines) expect(t).not.toMatch(/\bwrong\b|\bbad\b/i);
});

test("every clip has text for the device voices, with the right article", async ({ page }) => {
  const empty = await page.evaluate((names) => names.filter((n) => !clipText(n)), allClips());
  expect(empty).toEqual([]);
  const texts = await page.evaluate(() => ["a-owl", "a-bat", "is-a", "is-an", "is-amphibian", "grp-fish", "tap-pond", "p-1"].map(clipText));
  expect(texts).toEqual(["An owl", "A bat", "is a", "is an", "Damp skin and a big change. That's an amphibian!", "fish", "Tap the pond!", "You found the clue!"]);
  expect(await page.evaluate(() => [answerText(animalOf("eel")), answerText(animalOf("newt"))]))
    .toEqual(["An eel is a fish!", "A newt is an amphibian!"]);
});

// Recorded clips are the product; until both voices are recorded the built-in voices use the device
// voice. CLIPS_RECORDED must say which: true needs every clip, and a full set means flip it to true.
test("clips exist in both voices, or CLIPS_RECORDED says they aren't recorded yet", () => {
  const missing = missingClips("animal-detectives", allClips());
  if (C.CLIPS_RECORDED) expect(missing).toEqual([]);
  else expect(missing.length, "every clip exists: set CLIPS_RECORDED = true").toBeGreaterThan(0);
});

test("every clip the game can ask for is in the content tables", async ({ page }) => {
  const asked = await page.evaluate(() => {
    const out = new Set(["great", "try-again", "pick-animal", "which-group", "here-it-is", "all-right", "practise-again", "lets-practise"]);
    GROUPS.forEach((g) => {
      out.add(`is-${g.k}`);
      out.add(`grp-${g.k}`);
      g.beats.forEach((b, at) => {
        out.add(`beat-${b.k}`);
        promptClips({ type: "meet" }, { ...freshState(), group: g.k, at }).forEach((c) => out.add(c));
        for (let i = 1; i < (b.steps || 1); i++) out.add(`change-${i}`);
      });
    });
    ANIMALS.forEach((a) => {
      promptClips({ type: "quiz", animal: a.k }, freshState()).forEach((c) => out.add(c));
      answerClips(a.k).forEach((c) => out.add(c));
      out.add(`clue-${a.k}`);
    });
    PRAISE.forEach((_, i) => out.add(`p-${i}`));
    return [...out];
  });
  const known = new Set(allClips());
  expect(asked.filter((c) => !known.has(c))).toEqual([]);
  expect([...known].filter((c) => !asked.includes(c)), "clips nobody plays").toEqual([]);
});

test("generated rounds fit the mode and level: three answers, no repeats, pairs side by side", async ({ page }) => {
  const problems = await page.evaluate(() => {
    const out = [];
    for (const lv of ["little", "big"]) for (const m of ["meet", "quiz", "both"]) for (const size of [4, 6, 8]) for (const meets of [1, 2, 5]) {
      for (let r = 0; r < 25; r++) {
        mode = m; level = lv; roundSize = size; meetSize = meets;
        const d = makeDeck();
        const met = d.filter((q) => q.type === "meet"), quiz = d.filter((q) => q.type === "quiz");
        const id = `${lv}/${m}/${size}/${meets}`;
        if (met.length !== (m === "quiz" ? 0 : Math.min(meets, lv === "big" ? 5 : 3))) out.push(`${id}: ${met.length} meets`);
        if (quiz.length !== (m === "meet" ? 0 : size)) out.push(`${id}: ${quiz.length} questions`);
        if (m === "both" && d.slice(0, met.length).some((q) => q.type !== "meet")) out.push(`${id}: meets come first`);
        if (new Set(quiz.map((q) => q.animal)).size !== quiz.length) out.push(`${id}: repeated animal`);
        const on = activeGroups().map((g) => g.k);
        const per = {};
        quiz.forEach((q, i) => {
          const a = animalOf(q.animal);
          per[a.group] = (per[a.group] || 0) + 1;
          if (!on.includes(a.group)) out.push(`${id}: ${a.k} not at this level`);
          if (!q.choices.includes(a.group)) out.push(`${id}: answer not offered`);
          if (q.choices.length !== 3 || new Set(q.choices).size !== 3) out.push(`${id}: ${q.choices}`);
          if (q.choices.join() !== on.filter((k) => q.choices.includes(k)).join()) out.push(`${id}: order ${q.choices}`);
          if (lv === "little" && q.choices.join() !== "mammal,bird,fish") out.push(`${id}: ${q.choices}`);
          if (a.like && quiz[i + 1] && quiz[i + 1].animal === a.like && q.choices.join() !== quiz[i + 1].choices.join()) out.push(`${id}: pair choices differ`);
        });
        if (quiz.length && lv === "little" && Object.keys(per).length < 3) out.push(`${id}: a group is missing`);
        const pairs = quiz.filter((q, i) => quiz[i + 1] && animalOf(q.animal).like === quiz[i + 1].animal).length;
        if (quiz.length && lv === "big" && pairs < Math.max(1, Math.floor(size / 4))) out.push(`${id}: ${pairs} pairs`);
      }
    }
    return [...new Set(out)].slice(0, 20);
  });
  expect(problems).toEqual([]);
});
