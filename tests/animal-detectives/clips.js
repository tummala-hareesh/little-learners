// Every clip name Animal Detectives can play, derived from its content tables. Shared by
// tests/animal-detectives/content.spec.js and tools/voices/manifest.js (so the voice generator and the
// tests always agree on the list).

/** Globals of apps/animal-detectives/index.html that allClips() reads. */
const TABLES = ["GROUPS", "ANIMALS", "PRAISE", "PHRASES", "DEVICE_PHRASES"];

/** Clip names from the content tables C (an object holding the TABLES). */
function allClips(C) {
  const names = new Set([...Object.keys(C.PHRASES), ...Object.keys(C.DEVICE_PHRASES)]);
  C.PRAISE.forEach((_, i) => names.add(`p-${i}`));
  for (const g of C.GROUPS) {
    names.add(`is-${g.k}`);
    names.add(`grp-${g.k}`);
    for (const b of g.beats) { names.add(`beat-${b.k}`); names.add(`tap-${b.target}`); }
  }
  for (const a of C.ANIMALS) { names.add(`a-${a.k}`); names.add(`clue-${a.k}`); }
  return [...names];
}

/** Sentences the game builds from clips, for the listen-through page. */
const SAMPLES = [
  ["pick-animal"],
  ["tap-fur"],
  ["beat-hair", "tap-puppies"],
  ["beat-milk", "is-mammal"],
  ["beat-eggs", "is-bird"],
  ["beat-fins", "is-fish"],
  ["beat-nest", "is-reptile"],
  ["change-1"], ["change-2"],
  ["beat-change", "is-amphibian"],
  ["a-dolphin", "which-group"],
  ["p-1", "clue-dolphin", "a-dolphin", "is-a", "grp-mammal"],
  ["p-2", "clue-newt", "a-newt", "is-an", "grp-amphibian"],
  ["clue-owl", "a-owl", "is-a", "grp-bird"],
  ["try-again", "clue-eel"],
  ["great"],
];

module.exports = { TABLES, allClips, SAMPLES };
