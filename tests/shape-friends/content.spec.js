// Content-table integrity and question generation for Shape Friends.
const { test, expect } = require("@playwright/test");
const { openApp, missingClips } = require("../helpers");
const { allClips } = require("./clips");

let C;

test.beforeEach(async ({ page }) => {
  await openApp(page, "shape-friends");
  C = await page.evaluate(() => ({ SHAPES_2D, SHAPES_3D, OBJECTS, PRAISE, PHRASES, DEVICE_PHRASES, NUMBERS, SHAPE_INFO, SCENES }));
});

test("every shape has at least one real object, and every object has a known shape", () => {
  const shapes = [...C.SHAPES_2D, ...C.SHAPES_3D];
  expect(new Set(shapes).size).toBe(shapes.length);
  for (const s of shapes) {
    expect(C.OBJECTS.filter((o) => o.shape === s).length, `objects for ${s}`).toBeGreaterThan(0);
  }
  for (const o of C.OBJECTS) expect(shapes, `${o.k}.shape`).toContain(o.shape);
});

test("object keys are unique and every object has a name and emoji", () => {
  const keys = C.OBJECTS.map((o) => o.k);
  expect(new Set(keys).size).toBe(keys.length);
  for (const o of C.OBJECTS) {
    expect(o.k, JSON.stringify(o)).toMatch(/^[a-z]+$/);
    expect(o.say, o.k).toBeTruthy();
    expect(o.e, o.k).toBeTruthy();
  }
});

test("each shape set has enough shapes for the largest choice count", () => {
  expect(C.SHAPES_2D.length).toBeGreaterThanOrEqual(4);
  expect(C.SHAPES_3D.length).toBeGreaterThanOrEqual(4);
});

test("every clip the game can play exists in both voices", () => {
  expect(missingClips("shape-friends", allClips(C))).toEqual([]);
});

test("generated questions are always answerable, for every shape set and choice count", async ({ page }) => {
  const problems = await page.evaluate(() => {
    const out = [];
    for (const lv of ["little", "big"]) for (const k of ["2d", "3d", "both"]) {
      for (const n of [2, 3, 4]) {
        level = lv; kind = k; choiceCount = n;
        const allowed = shapeSet();
        for (let i = 0; i < 1700; i++) { // 2 levels × 3 sets × 3 counts = over 30,000 questions
          const q = makeQuestion();
          const tag = `${lv}/${k}/${n} ${q.type} ${q.target}`;
          if (!q.obj) { out.push(`${tag}: no object`); continue; }
          if (q.choices.length !== n) out.push(`${tag}: ${q.choices.length} choices`);
          if (!allowed.includes(q.target)) out.push(`${tag}: target outside ${k}`);
          if (q.obj.shape !== q.target) out.push(`${tag}: object ${q.obj.k} is a ${q.obj.shape}`);
          const names = q.choices.map((c) => (c && c.shape) || c);
          for (const [a, b] of TWINS) if (names.includes(a) && names.includes(b)) out.push(`${tag}: twins ${a}/${b}`);
          if (q.type === "find") {
            if (q.choices.some((c) => !c)) { out.push(`${tag}: undefined choice`); continue; }
            const shapes = q.choices.map((c) => c.shape);
            if (new Set(shapes).size !== n) out.push(`${tag}: duplicate shapes ${shapes}`);
            if (shapes.filter((s) => s === q.target).length !== 1) out.push(`${tag}: answer not unique`);
            if (shapes.some((s) => !allowed.includes(s))) out.push(`${tag}: distractor outside ${k}`);
          } else {
            if (new Set(q.choices).size !== n) out.push(`${tag}: duplicate names`);
            if (!q.choices.includes(q.target)) out.push(`${tag}: answer missing`);
            if (q.choices.some((s) => !allowed.includes(s))) out.push(`${tag}: choice outside ${k}`);
          }
        }
      }
    }
    return [...new Set(out)].slice(0, 20);
  });
  expect(problems).toEqual([]);
});

test("celebration text uses the right article for every object and shape", async ({ page }) => {
  const lines = await page.evaluate(() =>
    OBJECTS.map((o) => {
      deck = [{ type: "name", target: o.shape, obj: o, choices: [o.shape] }];
      states = [{ solved: true }];
      index = 0;
      renderQuestion();
      return document.getElementById("prompt").textContent;
    })
  );
  const an = (w) => (/^[aeiou]/i.test(w) ? "An" : "A");
  const bad = lines.filter((l) => {
    const same = l.match(/^This is (an?) (\w+)!$/); // a heart or a star, named like its shape
    if (same) return same[1] !== an(same[2]).toLowerCase();
    const m = l.match(/^(An?) (.+) is (an?) (\w+)!$/);
    return !m || m[1] !== an(m[2]) || m[3] !== an(m[4]).toLowerCase() || m[2] === m[4];
  });
  expect(bad).toEqual([]);
});

test("hint text uses the right article for every shape", async ({ page }) => {
  const lines = await page.evaluate(() =>
    SHAPES_2D.concat(SHAPES_3D).map((shape) => {
      const o = OBJECTS.find((x) => x.shape === shape);
      deck = [{ type: "name", target: shape, obj: o, choices: [shape] }];
      states = [{ solved: false }];
      index = 0;
      renderQuestion();
      showHint();
      return document.getElementById("msg").textContent;
    })
  );
  const bad = lines.filter((l) => {
    const m = l.match(/^This one is (an?) (\w+)!$/);
    return !m || m[1] !== (/^[aeiou]/i.test(m[2]) ? "an" : "a");
  });
  expect(bad).toEqual([]);
});

// Emoji are drawn by each device's font, so an emoji's *shape* can differ between devices
// (🧇 is square on some, round on others). Objects whose emoji shape isn't reliable are drawn as
// inline SVG; this checks the waffle — the only square object — really renders square.
test("the waffle is drawn square on every device (inline SVG, equal width and height)", async ({ page }) => {
  const box = await page.evaluate(() => {
    const w = OBJECTS.find((o) => o.k === "waffle");
    const host = document.createElement("span");
    host.className = "emo";
    host.style.fontSize = "100px";
    host.innerHTML = w.e;
    document.body.appendChild(host);
    const svg = host.querySelector("svg");
    const r = svg && svg.getBoundingClientRect();
    host.remove();
    return { shape: w.shape, isSvg: !!svg, w: r && Math.round(r.width), h: r && Math.round(r.height) };
  });
  expect(box.shape).toBe("square");
  expect(box.isSvg, "waffle should be an inline SVG, not the 🧇 emoji").toBe(true);
  expect(box.w).toBeGreaterThan(40);
  expect(box.w).toBe(box.h);
});

/* ---------- the shapes themselves ---------- */
const TWELVE = ["circle", "square", "rectangle", "triangle", "rhombus", "trapezoid", "hexagon", "pentagon", "octagon", "star", "heart", "semicircle"];

test("all 12 named shapes have a Meet card, two quiz objects and a place in a scene", () => {
  for (const s of TWELVE) {
    expect(C.SHAPES_2D, s).toContain(s);
    expect(C.SHAPE_INFO[s], s).toBeTruthy();
    expect(C.OBJECTS.filter((o) => o.shape === s).length, `objects for ${s}`).toBeGreaterThanOrEqual(2);
    expect(C.SCENES.some((x) => x.parts.some((p) => p.shape === s)), `scene with ${s}`).toBe(true);
  }
  expect(Object.keys(C.SHAPE_INFO).sort()).toEqual([...C.SHAPES_2D].sort());
});

test("the Little level uses only its seven shapes, in Meet and in its scenes", () => {
  const little = C.SHAPES_2D.filter((s) => !C.SHAPE_INFO[s].big);
  expect([...little].sort()).toEqual(["circle", "heart", "oval", "rectangle", "square", "star", "triangle"]);
  const scenes = C.SCENES.filter((s) => !s.big);
  expect(scenes.map((s) => s.k)).toEqual(["house", "butterfly"]);
  for (const s of scenes) for (const p of s.parts) expect(little, `${s.k} ${p.k}`).toContain(p.shape);
});

test("every line and change names the right shape, and every tap count is the number said", () => {
  const words = ["", "one", "two", "three", "four", "five", "six", "seven", "eight"];
  const sides = { square: 4, triangle: 3, rectangle: 4, rhombus: 4, pentagon: 5, hexagon: 6, octagon: 8, star: 5 };
  for (const [s, i] of Object.entries(C.SHAPE_INFO)) {
    expect(i.line, s).toContain(s);
    expect(i.still, s).toContain(`Is it still ${/^[aeiou]/.test(s) ? "an" : "a"} ${s}? Yes!`);
    expect(C.PHRASES[i.tap], s).toBeTruthy();
    expect(i.changes.length, s).toBeGreaterThan(0);
    if (i.says) expect(i.says.length, s).toBe(i.parts.length);
    if (sides[s]) {
      expect(i.parts.length, s).toBe(sides[s]);
      expect(i.line, s).toContain(words[sides[s]]);
    }
  }
});

test("every change and every scene part really is its shape, and stays in the picture", async ({ page }) => {
  const problems = await page.evaluate(() => {
    const out = [];
    const len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const sides = (p) => p.map((a, i) => { const b = p[(i + 1) % p.length]; return [b[0] - a[0], b[1] - a[1]]; });
    const cross = (a, b) => (a[0] * b[1] - a[1] * b[0]) / (Math.hypot(...a) * Math.hypot(...b));
    const dot = (a, b) => (a[0] * b[0] + a[1] * b[1]) / (Math.hypot(...a) * Math.hypot(...b));
    const near = (a, b, t = 0.02) => Math.abs(a - b) <= t * Math.max(Math.abs(a), Math.abs(b), 1);
    const corners = { triangle: 3, square: 4, rectangle: 4, rhombus: 4, trapezoid: 4, pentagon: 5, hexagon: 6, octagon: 8 };
    const check = (shape, pts, tag) => {
      const b = bbox(pts);
      if (b.x < 0 || b.y < 0 || b.x + b.w > 200 || b.y + b.h > 200) out.push(`${tag}: outside the picture`);
      const s = sides(pts), L = s.map((v) => Math.hypot(...v));
      if (corners[shape] && pts.length !== corners[shape]) out.push(`${tag}: ${pts.length} corners`);
      if (corners[shape]) s.forEach((v, i) => { if (cross(v, s[(i + 1) % s.length]) <= 0.05) out.push(`${tag}: corner ${i} isn't a corner`); });
      if (shape === "square" || shape === "rhombus") if (!L.every((x) => near(x, L[0]))) out.push(`${tag}: sides differ ${L}`);
      if (shape === "square" || shape === "rectangle") s.forEach((v, i) => { if (Math.abs(dot(v, s[(i + 1) % 4])) > 0.01) out.push(`${tag}: not square corners`); });
      if (shape === "rhombus" && Math.abs(dot(s[0], s[1])) < 0.1) out.push(`${tag}: it's a square`);
      if (shape === "rectangle" && near(L[0], L[1], 0.1)) out.push(`${tag}: it's a square`);
      if (shape === "trapezoid") {
        if (Math.abs(cross(s[0], s[2])) > 0.01) out.push(`${tag}: no parallel sides`);
        if (Math.abs(cross(s[1], s[3])) < 0.1) out.push(`${tag}: two pairs of parallel sides`);
      }
      if (shape === "circle") {
        const c = [b.x + b.w / 2, b.y + b.h / 2], r = pts.map((p) => len(p, c));
        if (!r.every((x) => near(x, r[0]))) out.push(`${tag}: not round`);
      }
      const mid = [b.x + b.w / 2, b.y + b.h / 2], radii = pts.map((p) => len(p, mid));
      if (shape === "oval" && near(Math.min(...radii), Math.max(...radii), 0.15)) out.push(`${tag}: looks like a circle`);
      if (shape === "semicircle") {
        const m = [(pts[0][0] + pts[32][0]) / 2, (pts[0][1] + pts[32][1]) / 2], r = pts.map((p) => len(p, m));
        if (!r.every((x) => near(x, r[0]))) out.push(`${tag}: not half a circle`);
      }
    };
    for (const s of SHAPES_2D) [{}, ...SHAPE_INFO[s].changes].forEach((c, i) => {
      if (c.to && c.to.length !== SHAPE_INFO[s].pts.length) out.push(`${s} ${i}: points don't match`);
      check(s, pose(s, c), `${s} pose ${i}`);
    });
    for (const sc of SCENES) {
      const keys = sc.parts.map((p) => p.k);
      if (new Set(keys).size !== keys.length) out.push(`${sc.k}: duplicate part`);
      if (sc.merge.some((k) => !keys.includes(k))) out.push(`${sc.k}: unknown merge`);
      for (const p of sc.parts) {
        check(p.shape, partPts(p), `${sc.k} ${p.k}`);
        if (!p.say.startsWith(`${Article(p.shape)} ${p.shape} `)) out.push(`${sc.k} ${p.k}: "${p.say}"`);
        const same = sc.parts.filter((o) => roleOf(o) === roleOf(p));
        if (same.some((o) => o.say !== p.say)) out.push(`${sc.k} ${p.k}: one clip, two texts`);
      }
    }
    return out;
  });
  expect(problems).toEqual([]);
});

test("no clip on disk is unused by the app", () => {
  const fs = require("fs");
  const path = require("path");
  const used = new Set(allClips(C).map((n) => `${n}.wav`));
  for (const dir of ["audio", "audio-m"]) {
    const extra = fs.readdirSync(path.join(__dirname, "../../apps/shape-friends", dir)).filter((f) => !used.has(f));
    expect(extra, dir).toEqual([]);
  }
});

test("the kite is drawn as a rhombus on every device, and there is no diamond", () => {
  const kite = C.OBJECTS.find((o) => o.k === "kite");
  expect(kite.shape).toBe("rhombus");
  expect(kite.e).toContain("<svg");
  expect(C.SHAPES_2D).not.toContain("diamond");
});
