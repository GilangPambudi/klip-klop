import assert from "node:assert/strict";
import fs from "node:fs";
import { after, test } from "node:test";

if (fs.existsSync(".env")) process.loadEnvFile(".env");
const skip = process.env.DATABASE_URL ? false : "DATABASE_URL is not set";

const { eq, inArray, like } = await import("drizzle-orm");
const { db } = await import("../src/lib/db/index.ts");
const { shares, shareViews, users } = await import("../src/lib/db/schema.ts");
const { touchUser, updateUser } = await import("../src/lib/db/accounts.ts");
const {
  canShare,
  changeCode,
  codeTaken,
  countView,
  forgetOldCodes,
  insertShare,
  isDuplicate,
  listShares,
  liveShare,
  ownShare,
  updateShare,
} = await import("../src/lib/db/shares.ts");

const owner = `test:${process.pid}-share`;
const code = (name) => `t${process.pid}-${name}`;
let made = 0;

const make = (name, values = {}) =>
  insertShare({
    code: code(name),
    activeCode: code(name),
    userId: owner,
    downloadToken: `t${process.pid}${made}`,
    title: name,
    storageKey: `t${process.pid}k${made++}`,
    status: "ready",
    createdAt: new Date(),
    expiresAt: null,
    ...values,
  });

after(async () => {
  if (skip) return;
  const rows = await db().select({ id: shares.id }).from(shares).where(eq(shares.userId, owner));
  if (rows.length > 0) await db().delete(shareViews).where(inArray(shareViews.shareId, rows.map((r) => r.id)));
  await db().delete(shares).where(eq(shares.userId, owner));
  await db().delete(users).where(like(users.id, `test:${process.pid}-%`));
  await db().$client.end();
});

test("a new account cannot share until an admin allows it", { skip }, async () => {
  await touchUser({ id: owner, provider: "test", name: "share", image: null });
  assert.equal(await canShare(owner), false);
  await updateUser(owner, { canShare: true });
  assert.equal(await canShare(owner), true);
  assert.equal(await canShare("test:nobody"), false);
});

test("two live clips cannot have the same link", { skip }, async () => {
  await make("same");
  assert.equal(await codeTaken(code("same")), true);
  await assert.rejects(make("same"), (error) => isDuplicate(error));
});

test("an ended or expired clip has no page and frees its link", { skip }, async () => {
  const ended = await make("ended");
  assert.equal((await liveShare(code("ended"))).id, ended);
  await updateShare(ended, { status: "ended", activeCode: null, endedAt: new Date() });
  assert.equal(await liveShare(code("ended")), null);
  await make("ended");

  await make("late", { expiresAt: new Date(Date.now() - 60_000) });
  assert.equal(await liveShare(code("late")), null);
  assert.equal(await codeTaken(code("late")), false);
});

test("an old link keeps working and stays taken until the clip ends", { skip }, async () => {
  const id = await make("first");
  const rename = async (name) => changeCode(await ownShare(id, owner), code(name));
  await rename("second");
  await rename("third");
  for (const name of ["first", "second", "third"]) {
    assert.equal((await liveShare(code(name))).id, id);
    assert.equal(await codeTaken(code(name)), true);
    assert.equal(await codeTaken(code(name), id), false);
  }

  await rename("first");
  assert.equal((await liveShare(code("first"))).code, code("first"));
  assert.equal((await liveShare(code("third"))).id, id);

  await updateShare(id, { status: "ended", activeCode: null, endedAt: new Date() });
  assert.equal(await liveShare(code("third")), null);
  assert.equal(await codeTaken(code("third")), false);
  await forgetOldCodes(id);
  const next = await make("third");
  assert.equal((await liveShare(code("third"))).id, next);
});

test("a clip that is still moving has no page yet", { skip }, async () => {
  await make("moving", { status: "moving" });
  assert.equal(await liveShare(code("moving")), null);
  assert.ok(!(await listShares(owner, 0)).rows.some((row) => row.title === "moving"));
});

test("a clip belongs to the account that shared it", { skip }, async () => {
  const id = await make("mine");
  assert.equal((await ownShare(id, owner)).id, id);
  assert.equal(await ownShare(id, "test:someone-else"), null);
});

test("one visitor counts once every 30 minutes", { skip }, async () => {
  const id = await make("views");
  assert.equal(await countView(id, "203.0.113.5"), true);
  assert.equal(await countView(id, "203.0.113.5"), false);
  assert.equal(await countView(id, "203.0.113.6"), true);
  await db().update(shareViews).set({ seenAt: new Date(Date.now() - 31 * 60 * 1000) }).where(eq(shareViews.shareId, id));
  assert.equal(await countView(id, "203.0.113.5"), true);
  assert.equal((await ownShare(id, owner)).views, 3);
  const [row] = await db().select().from(shareViews).where(eq(shareViews.shareId, id));
  assert.match(row.ipHash, /^[a-f0-9]{64}$/);
});
