// Run with: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { clipTitle, displayName, heightFromName, ownsFile, reusableName, uniqueBase } from "../src/lib/filenames.ts";

const A = "discord:111";

test("a new download is prefixed with its owner", () => {
  assert.equal(uniqueBase(A, "My Clip", []), "discord_111-My_Clip");
});

test("a taken name gets (2), then (3)", () => {
  const taken = ["discord_111-My_Clip.mp4"];
  assert.equal(uniqueBase(A, "My Clip", taken), "discord_111-My_Clip (2)");
  taken.push("discord_111-My_Clip (2).mp3");
  assert.equal(uniqueBase(A, "My Clip", taken), "discord_111-My_Clip (3)");
});

test("a download still in progress also counts as taken", () => {
  assert.equal(
    uniqueBase(A, "My Clip", ["discord_111-My_Clip.f137.mp4.part"]),
    "discord_111-My_Clip (2)",
  );
});

test("two accounts with the same name never collide", () => {
  assert.equal(
    uniqueBase("google:111", "My Clip", ["discord_111-My_Clip.mp4"]),
    "google_111-My_Clip",
  );
});

test("a hostile name cannot leave the folder or fake a prefix", () => {
  assert.equal(uniqueBase(A, "../../etc/passwd", []), "discord_111-etc_passwd");
  assert.equal(uniqueBase(A, "", []), "discord_111-clip");
});

test("ownership follows the full prefix, not a shared start", () => {
  assert.equal(ownsFile(A, "discord_111-x.mp4"), true);
  assert.equal(ownsFile("discord:11", "discord_111-x.mp4"), false);
  assert.equal(ownsFile(A, "x.mp4"), false);
});

test("the height comes back out of a generated name", () => {
  assert.equal(heightFromName("discord_111-My_Clip-75s-1080p.mp4"), 1080);
  assert.equal(heightFromName("discord_111-My_Clip-75s-720p (2).mp4"), 720);
  assert.equal(heightFromName("discord_111-My_Clip-75s-audio.mp3"), null);
  assert.equal(heightFromName("discord_111-best_1080p_setup.mp4"), null);
});

test("clipping again starts from the plain name", () => {
  assert.equal(reusableName("My_Clip-75s-720p (2).mp4"), "My_Clip-75s-720p");
  assert.equal(reusableName("My_Clip.mp3"), "My_Clip");
});

test("a clip title is readable and never empty", () => {
  assert.equal(clipTitle("You_ll_Be_in_My_Heart-80s-audio.ogg"), "You ll Be in My Heart");
  assert.equal(clipTitle("My_Clip-full-1024p (2).mp4"), "My Clip");
  assert.equal(clipTitle("Top-10_Songs.mp3"), "Top-10 Songs");
  assert.equal(clipTitle("-80s-audio.ogg"), "-80s-audio.ogg");
});

test("the shown name drops the prefix and keeps the number", () => {
  assert.equal(displayName(A, "discord_111-My_Clip (2).mp4"), "My_Clip (2).mp4");
});
