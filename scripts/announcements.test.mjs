import assert from "node:assert/strict";
import fs from "node:fs";
import { after, test } from "node:test";
import { readAnnouncementInput } from "../src/lib/announcement-input.ts";

if (fs.existsSync(".env")) process.loadEnvFile(".env");
const skip = process.env.DATABASE_URL ? false : "DATABASE_URL is not set";

const { eq, inArray, like } = await import("drizzle-orm");
const { db } = await import("../src/lib/db/index.ts");
const { announcements, users } = await import("../src/lib/db/schema.ts");
const { announcementsFor, createAnnouncement, markAnnouncementsRead, setAnnouncementActive } = await import(
  "../src/lib/db/announcements.ts"
);

const id = (name) => `test:${process.pid}-news-${name}`;
const make = (name) =>
  db().insert(users).values({
    id: id(name),
    provider: "test",
    name,
    credits: 3,
    createdAt: new Date(),
    lastLoginAt: new Date(),
  });
const creditsOf = async (name) => (await db().select().from(users).where(eq(users.id, id(name))))[0].credits;
const announce = (name, extra) =>
  createAnnouncement({ title: `for ${name}`, body: "", userId: id(name), credits: 0, days: null, ...extra });

after(async () => {
  if (skip) return;
  await db().delete(users).where(like(users.id, `test:${process.pid}-news-%`));
  await db().$client.end();
});

test("a bonus is added once and shown only to its user", { skip }, async () => {
  await make("a");
  await make("b");
  assert.equal(await announce("a", { credits: 10 }), 1);
  assert.equal(await creditsOf("a"), 13);
  assert.equal(await creditsOf("b"), 3);
  const [seen] = await announcementsFor(id("a"));
  assert.equal(seen.credits, 10);
  assert.equal(seen.read, false);
  assert.equal((await announcementsFor(id("b"))).some((a) => a.id === seen.id), false);
});

test("reading marks it read and gives nothing more", { skip }, async () => {
  await make("c");
  await announce("c", { credits: 5 });
  const [{ id: newsId }] = await announcementsFor(id("c"));
  await markAnnouncementsRead(id("c"), [newsId]);
  await markAnnouncementsRead(id("c"), [newsId]);
  assert.equal((await announcementsFor(id("c")))[0].read, true);
  assert.equal(await creditsOf("c"), 8);
});

test("an ended announcement is gone", { skip }, async () => {
  await make("d");
  await announce("d", { days: 1 });
  const rows = await announcementsFor(id("d"));
  const mine = rows.filter((a) => a.title === "for d").map((a) => a.id);
  await db().update(announcements).set({ expiresAt: new Date(Date.now() - 1000) }).where(inArray(announcements.id, mine));
  assert.equal((await announcementsFor(id("d"))).some((a) => mine.includes(a.id)), false);
});

test("turning one off hides it, turning it on brings it back without paying twice", { skip }, async () => {
  await make("e");
  await announce("e", { credits: 5 });
  const [{ id: newsId }] = await announcementsFor(id("e"));
  await markAnnouncementsRead(id("e"), [newsId]);
  await setAnnouncementActive(newsId, false);
  assert.equal((await announcementsFor(id("e"))).some((a) => a.id === newsId), false);
  await setAnnouncementActive(newsId, true);
  assert.equal((await announcementsFor(id("e"))).find((a) => a.id === newsId).read, true);
  assert.equal(await creditsOf("e"), 8);
});

test("bad input is refused", () => {
  const ok = { title: "Hi", body: "", userId: null, credits: 10, days: null };
  assert.deepEqual(readAnnouncementInput(ok), ok);
  for (const bad of [null, { ...ok, title: " " }, { ...ok, credits: -1 }, { ...ok, credits: 1.5 }, { ...ok, credits: "10" }, { ...ok, credits: 1001 }, { ...ok, days: 0 }, { ...ok, userId: "" }]) {
    assert.ok("error" in readAnnouncementInput(bad));
  }
});
