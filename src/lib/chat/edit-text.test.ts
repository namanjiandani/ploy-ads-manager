import assert from "node:assert/strict";
import { test } from "node:test";
import { aboutWords, newWords } from "./edit-text.ts";

test("picture edits pass on a layered ad", () => {
  for (const i of [
    "Change only the light to warmer, golden-hour tones",
    "Change only the background: remove the plant",
    "Change only the light to brighter. Keep the headline readable",
    "Change only the table to oak, keep the button area calm",
    "Change only the light to warmer and keep the headline readable",
    "Change only the light to warmer. The headline stays as it is.",
    "Change only the background behind the headline to be less busy",
    "Change only the shirt: remove the loose button",
  ])
    assert.equal(aboutWords(i), false, i);
});

test("edits of the words are sent to setText", () => {
  for (const i of ['Change only the headline to "Summer ready"', "Change only the button to blue", 'Change only the photo: add "SALE" in the corner', "Change only the price to be bigger", "Make the headline bigger", "Add a button"])
    assert.equal(aboutWords(i), true, i);
});

test("an older ad can restyle its text but not reword it here", () => {
  const ad = { headline: "Grip that lasts", cta: "Shop now" };
  assert.equal(newWords("Change only the headline to white", ad), false);
  assert.equal(newWords('Change only the headline "Grip that lasts" to white', ad), false);
  assert.equal(newWords('Change only the headline to "Summer ready"', ad), true);
});
