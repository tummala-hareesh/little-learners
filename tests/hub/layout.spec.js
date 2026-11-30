// Hub layout: tiles never overlap, stay big, and fit the screen (portrait or sideways) without
// scrolling whenever they can. Only when even the smallest tile size can't fit does the grid scroll.
const { test, expect } = require("@playwright/test");
const { openHub } = require("../helpers");

const MIN_TILE = 96;
const VIEWPORTS = [
  [320, 568], [375, 667], [390, 844], // phones
  [568, 320], [667, 375], [844, 390], // phones sideways
  [768, 1024], [1024, 768], [1920, 1080], // tablets, desktop
];

/** Let ResizeObserver and layout settle after a viewport change. */
async function settle(page) {
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
}

/** Show exactly n tiles: fake apps (copies of the real ones) fill up, extra real ones are dropped. */
async function useAppCount(page, n) {
  await page.evaluate((n) => {
    const base = APPS.slice();
    APPS.length = Math.min(APPS.length, n);
    for (let i = APPS.length; i < n; i++) {
      const a = base[i % base.length];
      APPS.push({ ...a, id: `fake-${i}`, name: a.name });
    }
    renderTiles();
    renderGobar();
    fitGrid();
  }, n);
  await settle(page);
}

/** Geometry of every tile and its label, plus the grid's visible box. */
function measure(page) {
  return page.evaluate(() => {
    const box = (el) => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, r: r.right, b: r.bottom }; };
    const grid = document.getElementById("grid");
    return {
      vw: innerWidth, vh: innerHeight,
      grid: box(grid), scrolls: grid.scrollHeight > grid.clientHeight + 1,
      innerW: grid.clientWidth - parseFloat(getComputedStyle(grid).paddingLeft) - parseFloat(getComputedStyle(grid).paddingRight),
      innerH: grid.clientHeight - parseFloat(getComputedStyle(grid).paddingTop) - parseFloat(getComputedStyle(grid).paddingBottom),
      gap: parseFloat(getComputedStyle(grid).columnGap) || 0,
      cols: getComputedStyle(grid).gridTemplateColumns.split(" ").filter(Boolean).length,
      tiles: [...grid.querySelectorAll(".tile")].map((t) => {
        const l = t.querySelector(".lbl");
        return { ...box(t), lbl: box(l), lblOverflow: l.scrollWidth > l.clientWidth + 1 };
      }),
    };
  });
}

function overlaps(a, b) {
  return a.x < b.r - 0.5 && b.x < a.r - 0.5 && a.y < b.b - 0.5 && b.y < a.b - 0.5;
}

for (const count of [0, 6, 8]) {
  for (const [w, h] of VIEWPORTS) {
    const label = count ? `${count} apps` : "real apps";
    test(`${label} at ${w}x${h}: no overlap, big tiles, whole labels, fits without scrolling when it can`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await openHub(page, { clock: false });
      if (count) await useAppCount(page, count);
      await settle(page);
      const m = await measure(page);
      expect(m.tiles.length).toBe(count || (await page.evaluate(() => APPS.length)));

      for (let i = 0; i < m.tiles.length; i++) {
        const t = m.tiles[i];
        expect(t.w, `tile ${i} width`).toBeGreaterThanOrEqual(MIN_TILE - 0.5);
        expect(Math.abs(t.w - t.h), `tile ${i} square`).toBeLessThan(1);
        expect(t.lblOverflow, `tile ${i} label overflows`).toBe(false);
        expect(t.lbl.x).toBeGreaterThanOrEqual(t.x - 0.5);
        expect(t.lbl.r).toBeLessThanOrEqual(t.r + 0.5);
        expect(t.lbl.y).toBeGreaterThanOrEqual(t.y - 0.5);
        expect(t.lbl.b).toBeLessThanOrEqual(t.b + 0.5);
        for (let j = i + 1; j < m.tiles.length; j++) {
          expect(overlaps(t, m.tiles[j]), `tiles ${i} and ${j} overlap`).toBe(false);
        }
      }

      const inView = (t) => t.x >= -0.5 && t.r <= m.vw + 0.5 && t.y >= m.grid.y - 0.5 && t.b <= Math.min(m.vh, m.grid.b) + 0.5;
      const allVisible = m.tiles.every(inView);
      // Could MIN_TILE tiles fit on this screen at all, in some column count?
      const canFit = m.tiles.some((_, c0) => {
        const c = c0 + 1, r = Math.ceil(m.tiles.length / c);
        return c * MIN_TILE + (c - 1) * m.gap <= m.innerW + 0.5 && r * MIN_TILE + (r - 1) * m.gap <= m.innerH + 0.5;
      });
      if (!count && canFit) {
        // The real games must all be on screen at once whenever the screen can hold them at MIN_TILE.
        // (With 6 games the smallest sideways phone, 568x320, can't: it scrolls, checked below.)
        expect(allVisible, "every real tile on screen").toBe(true);
      }
      if (!allVisible) {
        // Scrolling is only allowed when the grid really can't fit: then it must scroll and use the
        // most columns that still keep tiles at least MIN_TILE wide.
        expect(m.scrolls).toBe(true);
        const gap = await page.evaluate(() => parseFloat(getComputedStyle(document.getElementById("grid")).columnGap));
        const rowWidth = m.cols * m.tiles[0].w + (m.cols - 1) * gap;
        expect(rowWidth, "row fits the grid").toBeLessThanOrEqual(m.innerW + 0.5);
        if (m.cols < m.tiles.length) {
          const widest = (m.cols + 1) * MIN_TILE + m.cols * gap;
          expect(widest, "one more column of MIN_TILE tiles would still fit").toBeGreaterThan(m.innerW);
        }
      } else {
        expect(m.scrolls, "grid scrolls although everything fits").toBe(false);
      }

      // Arrow keys move by the real column count.
      await page.locator("#grid .tile").first().focus();
      await page.keyboard.press("ArrowDown");
      const focused = await page.evaluate(() => [...document.querySelectorAll("#grid .tile")].indexOf(document.activeElement));
      const below = m.tiles.findIndex((t, k) => k > 0 && Math.abs(t.x - m.tiles[0].x) < 1);
      expect(focused).toBe(below > 0 ? below : m.tiles.length - 1);
    });
  }
}

test("rotating the device re-fits the tiles without a reload and keeps the pick and focus", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await openHub(page, { clock: false });
  await settle(page);
  const before = await measure(page);
  await page.locator('#grid .tile[data-id="number-pals"]').click();
  await page.evaluate(() => { window.__notReloaded = true; });

  await page.setViewportSize({ width: 667, height: 375 });
  await settle(page);
  const after = await measure(page);
  expect(await page.evaluate(() => window.__notReloaded)).toBe(true);
  expect(after.cols).not.toBe(before.cols);
  expect(after.tiles.every((t) => t.y >= after.grid.y - 0.5 && t.b <= Math.min(after.vh, after.grid.b) + 0.5)).toBe(true);
  await expect(page.locator('#grid .tile[data-id="number-pals"]')).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('#grid .tile[data-id="number-pals"]')).toBeFocused();
});
