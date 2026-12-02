// Every clip name World Explorer can play, derived from its content tables. Shared by
// tests/world-explorer/content.spec.js and tools/voices/manifest.js (so the voice generator and the
// tests always agree on the list).

/** Globals of apps/world-explorer/index.html that allClips() reads. */
const TABLES = ["CONTINENTS", "ITEMS", "TOP", "PRAISE", "PHRASES", "DEVICE_PHRASES"];

/** Clip names from the content tables C (an object holding the TABLES). */
function allClips(C) {
  const names = new Set([...Object.keys(C.PHRASES), ...Object.keys(C.DEVICE_PHRASES)]);
  C.PRAISE.forEach((_, i) => names.add(`p-${i}`));
  for (const c of C.CONTINENTS) {
    names.add(`c-${c.k}`);
    names.add(`meet-${c.k}`);
    names.add(`n-${c.k}`);
  }
  for (const a of C.ITEMS) {
    names.add(`a-${a.k}`);
    names.add(`home-${a.k}`);
  }
  for (const t of C.TOP) names.add(`ctry-${t.k}`);
  return [...names];
}

/** Sentences the game builds from clips, for the listen-through page. */
const SAMPLES = [
  ["tap-meet"],
  ["c-africa", "meet-africa", "home-giraffe"],
  ["c-antarctica", "meet-antarctica", "home-emperor-penguin", "met-all"],
  ["find", "c-south-america"],
  ["p-1", "c-south-america"],
  ["c-europe", "try-again", "find", "c-asia"],
  ["a-kangaroo", "take-me-home"],
  ["a-pizza", "where-from"],
  ["p-2", "home-pizza"],
  ["a-pancakes", "where-from"],
  ["p-0", "home-pancakes"],
  ["a-weddell-seal", "take-me-home"],
  ["puzzle-start"], ["pick-piece"], ["c-australia", "puzzle-done"],
  ["tap-countries"],
  ["c-africa", "n-africa"], ["ctry-ke"],
  ["c-australia", "n-australia"], ["c-antarctica", "n-antarctica"], ["station"],
  ["seen-all"],
  ["fly-start", "fly-tap"], ["fly-curve", "fly-why", "fly-globe"],
  ["great"],
];

module.exports = { TABLES, allClips, SAMPLES };
