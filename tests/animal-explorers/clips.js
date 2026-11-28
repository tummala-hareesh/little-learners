// Every clip name Animal Explorers can play, derived from its content tables. Shared by
// tests/animal-explorers/content.spec.js and tools/voices/manifest.js (so the voice generator and the
// tests always agree on the list).

/** Globals of apps/animal-explorers/index.html that allClips() reads. */
const TABLES = ["WAYS", "GROUPS", "ANIMALS", "FACTS", "PRAISE", "PHRASES", "DEVICE_PHRASES"];

/** Clip names from the content tables C (an object holding the TABLES). */
function allClips(C) {
  const names = new Set([...Object.keys(C.PHRASES), ...Object.keys(C.DEVICE_PHRASES)]);
  C.PRAISE.forEach((_, i) => names.add(`p-${i}`));
  for (const a of C.ANIMALS) names.add(`a-${a.k}`);
  for (const k of Object.keys(C.FACTS)) names.add(`fact-${k}`);
  for (const w of C.WAYS) names.add(`way-${w.k}`);
  for (const g of C.GROUPS) names.add(`grp-${g.k}`);
  return [...names];
}

/** Sentences the game builds from clips (promptClips / answerClips), for the listen-through page. */
const SAMPLES = [
  ["a-bear", "winter-q"],
  ["p-0", "way-sleep", "fact-bear"],
  ["a-butterfly", "winter-q"],
  ["p-2", "way-trip", "fact-butterfly"],
  ["p-4", "way-stay", "fact-owl"],
  ["a-whale", "which-group"],
  ["p-1", "a-whale", "is-a", "grp-mammal"],
  ["p-3", "a-ant", "is-an", "grp-insect"],
  ["try-again", "a-shark", "which-group"],
  ["great"],
];

module.exports = { TABLES, allClips, SAMPLES };
