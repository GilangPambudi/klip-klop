import crypto from "crypto";
import { and, count, desc, eq, inArray, isNotNull, lt, lte, ne, sql } from "drizzle-orm";
import { db } from "./index.ts";
import { shareOldCodes, shares, shareViews, users } from "./schema.ts";
import type { SharePage, ShareRow, ShareStatus } from "../share-types.ts";

export type Share = typeof shares.$inferSelect;

const PAGE_SIZE = 10;
const VIEW_WINDOW_MS = 30 * 60 * 1000;
const VIEW_TTL_MS = 24 * 60 * 60 * 1000;

export async function canShare(id: string) {
  try {
    const [row] = await db().select({ allowed: users.canShare }).from(users).where(eq(users.id, id));
    return row?.allowed ?? false;
  } catch {
    return false;
  }
}

export async function sharerIds(): Promise<Set<string>> {
  try {
    const rows = await db().select({ id: users.id }).from(users).where(eq(users.canShare, true));
    return new Set(rows.map((r) => r.id));
  } catch {
    return new Set();
  }
}

export function shareRow(share: Share): ShareRow {
  return {
    id: share.id,
    code: share.code,
    path: `/v/${share.code}`,
    title: share.title,
    size: share.size,
    views: share.views,
    durationMs: share.durationMs,
    width: share.width,
    height: share.height,
    allowDownload: share.allowDownload,
    status: isOver(share) ? "ended" : (share.status as ShareStatus),
    createdAt: share.createdAt.toISOString(),
    expiresAt: share.expiresAt?.toISOString() ?? null,
    endedAt: share.endedAt?.toISOString() ?? (isOver(share) ? (share.expiresAt?.toISOString() ?? null) : null),
  };
}

function isOver(share: Share) {
  return share.status === "ended" || (share.expiresAt !== null && share.expiresAt <= new Date());
}

export function isDuplicate(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const { code, cause } = error as { code?: string; cause?: unknown };
  return code === "ER_DUP_ENTRY" || isDuplicate(cause);
}

async function shareByOldCode(code: string) {
  const [row] = await db()
    .select({ share: shares })
    .from(shareOldCodes)
    .innerJoin(shares, eq(shares.id, shareOldCodes.shareId))
    .where(eq(shareOldCodes.code, code));
  return row?.share;
}

export async function codeTaken(code: string, exceptId?: number) {
  const [current] = await db().select().from(shares).where(eq(shares.activeCode, code));
  return [current, await shareByOldCode(code)].some((share) => !!share && share.id !== exceptId && !isOver(share));
}

export async function insertShare(values: typeof shares.$inferInsert) {
  const [result] = await db().insert(shares).values(values);
  return result.insertId;
}

export async function updateShare(id: number, values: Partial<typeof shares.$inferInsert>) {
  await db().update(shares).set(values).where(eq(shares.id, id));
}

export async function changeCode(share: Share, code: string, values: Partial<typeof shares.$inferInsert> = {}) {
  await db().transaction(async (tx) => {
    await tx.update(shares).set({ ...values, code, activeCode: code }).where(eq(shares.id, share.id));
    await tx.delete(shareOldCodes).where(inArray(shareOldCodes.code, [code, share.code]));
    await tx.insert(shareOldCodes).values({ code: share.code, shareId: share.id });
  });
}

export async function forgetOldCodes(shareId: number) {
  await db().delete(shareOldCodes).where(eq(shareOldCodes.shareId, shareId));
}

export async function ownShare(id: number, owner: string) {
  const [row] = await db()
    .select()
    .from(shares)
    .where(and(eq(shares.id, id), eq(shares.userId, owner), ne(shares.status, "failed")));
  return row ?? null;
}

export async function liveShare(code: string) {
  const [current] = await db().select().from(shares).where(eq(shares.activeCode, code));
  const row = current ?? (await shareByOldCode(code));
  if (!row || isOver(row) ||!["ready", "missing"].includes(row.status)) return null;
  return row;
}

export async function listShares(owner: string, wanted: number): Promise<SharePage> {
  const mine = and(eq(shares.userId, owner), inArray(shares.status, ["ready", "missing", "ended"]));
  const [{ total }] = await db().select({ total: count() }).from(shares).where(mine);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(wanted, pages - 1);
  const rows = await db()
    .select()
    .from(shares)
    .where(mine)
    .orderBy(desc(shares.createdAt), desc(shares.id))
    .limit(PAGE_SIZE)
    .offset(page * PAGE_SIZE);
  return { rows: rows.map(shareRow), total, pages, page };
}

export async function sharesFor(tokens: string[]): Promise<Map<string, ShareRow>> {
  if (tokens.length === 0) return new Map();
  try {
    const rows = await db()
      .select()
      .from(shares)
      .where(and(inArray(shares.downloadToken, tokens), ne(shares.status, "failed")));
    return new Map(rows.map((row) => [row.downloadToken, shareRow(row)]));
  } catch {
    return new Map();
  }
}

export async function expiredShares() {
  return db()
    .select()
    .from(shares)
    .where(and(isNotNull(shares.activeCode), lte(shares.expiresAt, new Date())));
}

export async function purgeQueue() {
  return db().select().from(shares).where(eq(shares.purgePending, true)).limit(200);
}

export async function failInterruptedShares() {
  await db()
    .update(shares)
    .set({ status: "failed", activeCode: null, purgePending: true, endedAt: new Date() })
    .where(eq(shares.status, "moving"));
}

function hashIp(ip: string) {
  const day = new Date().toISOString().slice(0, 10);
  return crypto.createHash("sha256").update(`${day}:${process.env.AUTH_SECRET ?? "local"}:${ip}`).digest("hex");
}

export async function countView(shareId: number, ip: string) {
  const ipHash = hashIp(ip);
  const now = new Date();
  const [again] = await db()
    .update(shareViews)
    .set({ seenAt: now })
    .where(
      and(
        eq(shareViews.shareId, shareId),
        eq(shareViews.ipHash, ipHash),
        lt(shareViews.seenAt, new Date(now.getTime() - VIEW_WINDOW_MS)),
      ),
    );
  let fresh = again.affectedRows > 0;
  if (!fresh) {
    const [first] = await db().execute(
      sql`INSERT IGNORE INTO share_views (share_id, ip_hash, seen_at) VALUES (${shareId}, ${ipHash}, ${now})`,
    );
    fresh = (first as unknown as { affectedRows: number }).affectedRows === 1;
  }
  if (fresh) {
    await db().update(shares).set({ views: sql`${shares.views} + 1` }).where(eq(shares.id, shareId));
  }
  return fresh;
}

export async function sweepViews() {
  await db().delete(shareViews).where(lt(shareViews.seenAt, new Date(Date.now() - VIEW_TTL_MS)));
}
