// Every clip name World Explorer can play, derived from its content tables. Shared by
// tests/world-explorer/content.spec.js and tools/voices/manifest.js (so the voice generator and the
// tests always agree on the list).

/** Globals of apps/world-explorer/index.html that allClips() reads. */
const TABLES = ["CONTINENTS", "ANIMALS", "PRAISE", "PHRASES", "DEVICE_PHRASES"];

/** Clip names from the content tables C (an object holding the TABLES). */
function allClips(C) {
  const names = new Set([...Object.keys(C.PHRASES), ...Object.keys(C.DEVICE_PHRASES)]);
  C.PRAISE.forEach((_, i) => names.add(`p-${i}`));
  for (const c of C.CONTINENTS) {
    names.add(`c-${c.k}`);
    names.add(`meet-${c.k}`);
  }
  for (const a of C.ANIMALS) {
    names.add(`a-${a.k}`);
    names.add(`home-${a.k}`);
  }
  return [...names];
}

/** Sentences the game builds from clips, for the listen-through page. */
const SAMPLES = [
  ["tap-meet"],
  ["c-africa", "meet-africa", "home-giraffe"],
  ["c-antarctica", "meet-antarctica", "home-emperor-penguin", "met-all"],
  ["c-europe", "meet-europe"],
  ["find", "c-south-america"],
  ["p-1", "c-south-america"],
  ["c-europe", "try-again", "find", "c-asia"],
  ["a-kangaroo", "take-me-home"],
  ["a-emperor-penguin", "take-me-home"],
  ["a-bison", "take-me-home"],
  ["p-2", "home-kangaroo"],
  ["c-africa", "try-again", "take-me-home"],
  ["puzzle-start"], ["pick-piece"], ["c-australia", "puzzle-done"],
  ["great"],
];

module.exports = { TABLES, allClips, SAMPLES };
