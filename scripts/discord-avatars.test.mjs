import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { discordAvatarUrl, refreshDiscordAvatars } from "../src/lib/discord-avatars.ts";

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });

const ID = "175928847299117063";
const user = (avatar) => ({ id: ID, avatar, discriminator: "0" });
const url = (hash) => `https://cdn.discordapp.com/avatars/${ID}/${hash}.png`;

function setup(response, image) {
  const saved = [];
  const calls = [];
  globalThis.fetch = async (address, init) => {
    calls.push({ address, auth: init.headers.Authorization });
    return response();
  };
  const store = {
    list: async () => [{ id: `discord:${ID}`, image }],
    save: async (id, next) => { saved.push([id, next]); },
  };
  return { saved, calls, run: () => refreshDiscordAvatars("tok", store, 0) };
}

test("builds static, animated and default avatar links", () => {
  assert.equal(discordAvatarUrl(user("abc")), url("abc"));
  assert.match(discordAvatarUrl(user("a_abc")), /a_abc\.gif$/);
  const index = (BigInt(ID) >> 22n) % 6n;
  assert.equal(discordAvatarUrl(user(null)), `https://cdn.discordapp.com/embed/avatars/${index}.png`);
});

test("saves a changed picture", async () => {
  const t = setup(() => Response.json(user("new")), url("old"));
  assert.equal(await t.run(), 1);
  assert.deepEqual(t.saved, [[`discord:${ID}`, url("new")]]);
  assert.deepEqual(t.calls, [{ address: `https://discord.com/api/v10/users/${ID}`, auth: "Bot tok" }]);
});

test("leaves unchanged and deleted accounts alone", async () => {
  const same = setup(() => Response.json(user("old")), url("old"));
  assert.equal(await same.run(), 0);
  assert.deepEqual(same.saved, []);
  const gone = setup(() => new Response(null, { status: 404 }), url("old"));
  assert.equal(await gone.run(), 0);
  assert.deepEqual(gone.saved, []);
});

test("stops on a bad token or rate limit without touching pictures", async () => {
  for (const status of [401, 429]) {
    const t = setup(() => new Response(null, { status }), url("old"));
    await assert.rejects(t.run(), new RegExp(String(status)));
    assert.deepEqual(t.saved, []);
  }
});
