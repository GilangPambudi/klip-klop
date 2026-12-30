import assert from "node:assert/strict";
import { test } from "node:test";
import {
  cleanTitle,
  expiryFor,
  keepMs,
  randomCode,
  uploadIdFrom,
  uploadSource,
  validCode,
} from "../src/lib/share-rules.ts";

const HOUR = 60 * 60 * 1000;

test("a link code is 3 to 40 lowercase letters, numbers or hyphens", () => {
  for (const code of ["abc", "balon-sunan-ibu", "a1-b2", "9".repeat(40)]) assert.equal(validCode(code), true, code);
  for (const code of ["", "ab", "Balon", "a b c", "-abc", "abc-", "a/b", "é12", "9".repeat(41)]) {
    assert.equal(validCode(code), false, code);
  }
});

test("a random code is six characters and always valid", () => {
  const codes = Array.from({ length: 200 }, randomCode);
  assert.ok(codes.every((code) => code.length === 6 && validCode(code)));
  assert.ok(new Set(codes).size > 190);
});

test("a lifetime is hours, days or forever", () => {
  assert.equal(keepMs("1h"), HOUR);
  assert.equal(keepMs("7d"), 7 * 24 * HOUR);
  assert.equal(keepMs("forever"), null);
  for (const keep of ["", "0d", "-1d", "1.5h", "7", "7w", "99999d"]) assert.equal(keepMs(keep), undefined, keep);
  assert.equal(expiryFor("1d", 0).getTime(), 24 * HOUR);
  assert.equal(expiryFor("forever"), null);
  assert.equal(expiryFor("soon"), undefined);
});

test("a title loses control characters and extra spaces", () => {
  assert.equal(cleanTitle("  Balon\n malam\t2 "), "Balon malam 2");
  assert.equal(cleanTitle("🎈".repeat(300)), "🎈".repeat(200));
  assert.equal(cleanTitle(undefined), "");
});

test("an upload source is told apart from a link", () => {
  const id = "a".repeat(32);
  assert.equal(uploadIdFrom(uploadSource(id)), id);
  for (const source of ["https://youtu.be/x", "upload:../../etc", "upload:", id]) assert.equal(uploadIdFrom(source), null);
});
