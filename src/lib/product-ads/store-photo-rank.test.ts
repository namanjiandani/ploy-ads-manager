import assert from "node:assert/strict";
import { test } from "node:test";
import { photosToConsider, rankPhotos, type PhotoCandidate, type PhotoRead } from "./store-photo-rank.ts";

const good: PhotoRead = { shows: "product", addedText: false, wholeProduct: true, matches: "yes", looseExtras: false };
const photo = (url: string, read: Partial<PhotoRead> | null = {}, rest: Partial<PhotoCandidate> = {}): PhotoCandidate => ({ url, plain: true, used: false, read: read && { ...good, ...read }, ...rest });
const best = (...list: PhotoCandidate[]) => rankPhotos(list)[0].url;

test("the store's first photo wins when nothing is wrong with it", () => {
  assert.equal(best(photo("a"), photo("b")), "a");
});

test("each thing that spoils an ad loses to a clean photo", () => {
  const spoilt: Partial<PhotoRead>[] = [{ addedText: true }, { shows: "graphic" }, { matches: "no" }, { matches: "other_version" }, { wholeProduct: false }, { shows: "close_up" }, { looseExtras: true }];
  for (const s of spoilt) assert.equal(best(photo("a", s), photo("b")), "b", JSON.stringify(s));
  assert.equal(best(photo("a", {}, { plain: false }), photo("b")), "b", "a busy backdrop");
  assert.equal(best(photo("a", {}, { used: true }), photo("b")), "b", "already on an ad");
});

test("another colour on a plain backdrop beats the right one on a busy one, but a wrong product never does", () => {
  assert.equal(best(photo("a", { shows: "place" }, { plain: false }), photo("b", { matches: "other_version" })), "b");
  assert.equal(best(photo("a", { shows: "place" }, { plain: false }), photo("b", { matches: "no" })), "a");
  assert.equal(best(photo("a", { shows: "place" }, { plain: false }), photo("b", { addedText: true })), "a");
});

test("with no answer from the model, a plain backdrop decides, and there is always a photo", () => {
  assert.equal(best(photo("a", null, { plain: false }), photo("b", null)), "b");
  assert.equal(best(photo("a", { addedText: true, matches: "no" }, { plain: false })), "a");
});

test("the photos looked at start at the main one", () => {
  const images = ["a", "b", "c", "d"].map((url) => ({ url }));
  assert.deepEqual(photosToConsider(images, "c", 3), ["c", "d", "a"]);
  assert.deepEqual(photosToConsider(images, "gone", 2), ["a", "b"]);
  assert.deepEqual(photosToConsider([{ url: "a" }, { url: "a" }, {}, null], null, 5), ["a"]);
  assert.deepEqual(photosToConsider(null, null, 5), []);
});
