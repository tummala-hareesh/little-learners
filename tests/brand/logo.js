// The Little Wonderhands logo (locked 2026-12-17: the "W · Overlap" mark). The single source of truth:
// pages carry exact copies of these strings and tests/brand checks they still match. Don't redraw it.
//
// A "w" made of two strokes: the big pink stroke (the grown-up) in front of the small blue stroke (the child),
// with a yellow sparkle (wonder) above. The mask cuts a gap in the blue stroke where the pink one crosses it,
// so the mark works on any background.
const PINK = "#ff8a9e", BLUE = "#3fb8e6", YELLOW = "#ffc93c", INK = "#111111";
const VIEWBOX = "14 16 172 154";
const BIG = "32,64 64,150 104,86", SMALL = "96,92 132,150 162,80";
const SPARKLE = "M100 22Q103.6 38.4 120 42Q103.6 45.6 100 62Q96.4 45.6 80 42Q96.4 38.4 100 22Z";

const line = (points, colour, width, extra = "") =>
  `<polyline points="${points}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"${extra}/>`;

/** The mark's inner SVG in the given colours (big stroke, small stroke, sparkle). */
function mark(big, small, sparkle) {
  return `<defs><mask id="wh-gap" maskUnits="userSpaceOnUse" x="0" y="0" width="200" height="200">` +
    `<rect width="200" height="200" fill="#fff"/>${line(BIG, "#000", 40)}</mask></defs>` +
    line(SMALL, small, 24, ' mask="url(#wh-gap)"') + line(BIG, big, 28) + `<path d="${SPARKLE}" fill="${sparkle}"/>`;
}

const COLOR = mark(PINK, BLUE, YELLOW); // hub, welcome page, screens
const MONO = mark(INK, INK, INK); // prints and book interiors (black ink)
const FAVICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="14 7 172 172">${COLOR}</svg>`;
const FAVICON = "data:image/svg+xml," + encodeURIComponent(FAVICON_SVG);
const NAME = "Little Wonderhands";

module.exports = { COLOR, MONO, FAVICON, FAVICON_SVG, VIEWBOX, NAME, PINK, BLUE, YELLOW };
