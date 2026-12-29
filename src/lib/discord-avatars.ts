import { setTimeout as sleep } from "node:timers/promises";
import { discordImages, updateImage } from "./db/accounts.ts";

const REFRESH_EVERY_MS = 60 * 60 * 1000;
const FIRST_RUN_DELAY_MS = 30 * 1000;
// Spreads the calls out so a full pass stays clear of Discord's rate limit.
const GAP_MS = 1000;
const TIMEOUT_MS = 10 * 1000;

interface DiscordUser {
  id: string;
  avatar: string | null;
  discriminator: string;
}

/** Same URLs the Auth.js Discord provider builds at sign-in. */
export function discordAvatarUrl({ id, avatar, discriminator }: DiscordUser) {
  if (avatar === null) {
    const index =
      discriminator === "0"
        ? Number((BigInt(id) >> BigInt(22)) % BigInt(6))
        : Number(discriminator) % 5;
    return `https://cdn.discordapp.com/embed/avatars/${index}.png`;
  }
  const format = avatar.startsWith("a_") ? "gif" : "png";
  return `https://cdn.discordapp.com/avatars/${id}/${avatar}.${format}`;
}

interface Store {
  list: () => Promise<{ id: string; image: string | null }[]>;
  save: (id: string, image: string) => Promise<void>;
}

/** Checks every Discord account once; returns how many pictures changed. */
export async function refreshDiscordAvatars(
  token: string,
  store: Store = { list: discordImages, save: updateImage },
  gapMs = GAP_MS,
) {
  let changed = 0;
  for (const { id, image } of await store.list()) {
    const res = await fetch(`https://discord.com/api/v10/users/${id.slice("discord:".length)}`, {
      headers: { Authorization: `Bot ${token}` },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    // A deleted Discord account keeps its last picture.
    if (res.status !== 404) {
      // Bad token, rate limit or outage: the rest would fail too, so wait for the next pass.
      if (!res.ok) throw new Error(`Discord answered ${res.status}`);
      const latest = discordAvatarUrl((await res.json()) as DiscordUser);
      if (latest !== image) {
        await store.save(id, latest);
        changed++;
      }
    }
    await sleep(gapMs);
  }
  return changed;
}

/** Refreshes Discord pictures shortly after startup, then every hour. */
export function startAvatarRefresh() {
  const token = process.env.DISCORD_BOT_TOKEN;
  if (!token || !process.env.AUTH_SECRET) return;

  const run = async () => {
    try {
      const changed = await refreshDiscordAvatars(token);
      if (changed > 0) console.log(`Updated ${changed} Discord avatar(s)`);
    } catch (error) {
      console.error("Discord avatar refresh failed:", error);
    }
    // Scheduled after the pass ends, so two passes never overlap.
    setTimeout(run, REFRESH_EVERY_MS).unref();
  };
  setTimeout(run, FIRST_RUN_DELAY_MS).unref();
}
