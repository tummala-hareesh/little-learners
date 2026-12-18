// Grown-ups pages: which free prints show, and in what order. The owner edits this file; nothing else needs to change.
//
// · One line per game. Each name is a print file in apps/<game>/extras/, without "print-" and ".html"
//   ("flat-shapes" = print-flat-shapes.html).
// · Leave a name out to hide that print. Move it to change the order. Leave a whole game out to show all its prints.
// · Up to 6 prints show on the first page; more continue on page 2, 3…
// · Tests (tests/extras/pages.spec.js) fail if a name has no print file, so a typo can't slip through.
var EXTRAS_PRINTS = {
  "shape-friends": ["flat-shapes", "solid-shapes", "match-shapes", "build-a-truck", "shape-hunt"],
  "word-pictures": ["alphabet", "letter-tiles", "trace-words", "picture-match", "sound-boxes", "first-sound-hunt"],
  "number-pals": ["numbers-poster", "race-to-10", "dot-cards", "trace-numbers", "count-and-circle", "count-and-match", "counting-hunt"],
  "sign-spotters": ["signs-poster", "colour-the-light", "sign-match", "colour-the-signs", "sign-walk"],
  "animal-explorers": ["winter-ways", "bird-count", "animal-groups", "winter-homes", "draw-winter", "nature-walk"],
  "cloud-makers": ["water-cycle", "label-the-cycle", "weather-chart", "cloud-spotter", "rain-gauge"],
  "animal-detectives": ["groups-poster", "clue-match", "animal-sort", "frog-life-cycle", "tricky-twins"],
  "world-explorer": ["colour-the-continents", "where-from", "colour-the-flags", "my-passport", "food-hunt"],
};
