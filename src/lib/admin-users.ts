import { downloadCounts, heldUserIds, listUsers } from "@/lib/db/accounts";
import { lastLoginIps } from "@/lib/db/events";
import { sharerIds } from "@/lib/db/shares";

export async function usersForAdmin() {
  const users = await listUsers();
  const [ips, held, counts, sharers] = await Promise.all([
    lastLoginIps(users.map((u) => u.id)),
    heldUserIds(),
    downloadCounts(),
    sharerIds(),
  ]);
  return users.map((u) => ({
    id: u.id,
    provider: u.provider,
    name: u.name,
    image: u.image,
    credits: u.credits,
    unlimited: u.unlimited,
    banned: u.banned,
    admin: u.admin,
    canShare: sharers.has(u.id),
    held: held.has(u.id),
    downloads: counts[u.id] ?? 0,
    lastLoginAt: u.lastLoginAt.toISOString(),
    lastIp: ips[u.id] ?? null,
  }));
}
