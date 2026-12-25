import assert from "node:assert/strict";
import { test } from "node:test";
import { isStoredUrl } from "./stored-url.ts";

const base = "https://abc.supabase.co";

test("only our own bucket's public files pass", () => {
  assert.ok(isStoredUrl(`${base}/storage/v1/object/public/ad-images/o/a/v.png`, base));
  for (const url of [
    "https://evil.example/storage/v1/object/public/ad-images/x.png",
    `${base}/storage/v1/object/public/ad-images/../../../../rest/v1/ads`,
    `${base}/rest/v1/ads`,
    `${base}@evil.example/storage/v1/object/public/ad-images/x.png`,
    "http://169.254.169.254/latest/meta-data",
    "not a url",
    "",
  ])
    assert.equal(isStoredUrl(url, base), false, url);
});
