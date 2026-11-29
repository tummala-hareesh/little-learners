// Every clip name Cloud Makers can play, derived from its content tables. Shared by
// tests/cloud-makers/content.spec.js and tools/voices/manifest.js (so the voice generator and the
// tests always agree on the list).

/** Globals of apps/cloud-makers/index.html that allClips() reads. */
const TABLES = ["STEPS", "PRAISE", "PHRASES", "DEVICE_PHRASES"];

/** Clip names from the content tables C (an object holding the TABLES). */
function allClips(C) {
  const names = new Set([...Object.keys(C.PHRASES), ...Object.keys(C.DEVICE_PHRASES)]);
  C.PRAISE.forEach((_, i) => names.add(`p-${i}`));
  for (const s of C.STEPS) {
    names.add(`step-${s.k}`);
    names.add(`word-${s.k}`);
    if (s.snow) names.add(`snow-${s.k}`);
  }
  return [...names];
}

/** Sentences the game builds from clips, for the listen-through page. */
const SAMPLES = [
  ["tap-sun"],
  ["step-evap", "tap-wind"],
  ["step-cond", "tap-cloud"],
  ["step-prec", "tap-sea"],
  ["step-coll", "cycle"],
  ["warm-or-cold"],
  ["snow-prec", "tap-sea"],
  ["snow-coll", "cycle"],
  ["whats-happening"],
  ["word-evap"], ["word-cond"], ["word-prec"], ["word-coll"],
  ["try-again", "whats-happening"],
  ["p-1", "step-cond"],
  ["great"],
];

module.exports = { TABLES, allClips, SAMPLES };
