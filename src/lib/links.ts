import crypto from "crypto";
import fs from "fs";
import path from "path";
import { and, asc, count, desc, eq, gt, like, or, sql } from "drizzle-orm";
import { DOWNLOAD_DIR } from "./downloader";
import { displayName, heightFromName, uniqueBase } from "./filenames";
import { parseLink, platformLabel } from "./platforms";
import { db } from "./db/index";
import { downloads, users } from "./db/schema";
import { getConfig } from "./db/config";
import { sharesFor } from "./db/shares";
import { isUploadSource } from "./share-rules";
import type { ShareRow } from "./share-types";

/** How long a finished download lives, from `retention_hours` in the config table. */
async function retentionMs() {
  return (await getConfig()).retentionHours * 60 * 60 * 1000;
}

interface NewLink {
  /** Name on disk, as returned by downloadPart. */
  file: string;
  owner: string;
  sourceUrl: string;
  start: string;
  end: string;
  format: string;
  height: number | null;
}

export async function createLink({ file, owner, sourceUrl, start, end, format, height }: NewLink) {
  const token = crypto.randomBytes(9).toString("base64url");
  const now = Date.now();
  await db().insert(downloads).values({
    token,
    userId: owner,
    file,
    sourceUrl: sourceUrl.slice(0, 512),
    startTime: start,
    endTime: end,
    format,
    height,
    createdAt: new Date(now),
    expiresAt: new Date(now + (await retentionMs())),
  });
  return token;
}

export async function resolveLink(token: string) {
  const [row] = await db()
    .select()
    .from(downloads)
    .where(and(eq(downloads.token, token), gt(downloads.expiresAt, new Date())));
  if (!row) return null;

  // The row stores a bare filename, but treat it as untrusted anyway.
  const filePath = path.join(DOWNLOAD_DIR, path.basename(row.file));
  if (!fs.existsSync(filePath)) return null;

  return { filePath, filename: displayName(row.userId, path.basename(row.file)) };
}

export async function ownLink(token: string, owner: string) {
  const [row] = await db()
    .select()
    .from(downloads)
    .where(and(eq(downloads.token, token), eq(downloads.userId, owner), gt(downloads.expiresAt, new Date())));
  if (!row) return null;
  const filePath = path.join(DOWNLOAD_DIR, path.basename(row.file));
  return fs.existsSync(filePath) ? { filePath, format: row.format } : null;
}

export async function recordUploadShare(owner: string, sourceUrl: string, title: string, height: number) {
  const token = crypto.randomBytes(9).toString("base64url");
  const now = new Date();
  await db().insert(downloads).values({
    token,
    userId: owner,
    file: `${uniqueBase(owner, title, [])}.mp4`,
    sourceUrl,
    startTime: "00:00:00",
    endTime: "00:00:00",
    format: "mp4",
    height,
    createdAt: now,
    expiresAt: now,
  });
  return token;
}

export async function forgetLink(token: string) {
  await db().delete(downloads).where(eq(downloads.token, token));
}

export async function expireLink(token: string) {
  const [row] = await db().select().from(downloads).where(eq(downloads.token, token));
  if (!row) return;
  fs.rmSync(path.join(DOWNLOAD_DIR, path.basename(row.file)), { force: true });
  await db().update(downloads).set({ expiresAt: new Date() }).where(eq(downloads.token, token));
}

export async function countFileDownload(token: string) {
  await db()
    .update(downloads)
    .set({ fileDownloads: sql`${downloads.fileDownloads} + 1` })
    .where(eq(downloads.token, token));
}

const HISTORY_PAGE = 10;
const ALL_CLIPS_PAGE = 20;

export interface HistoryRow {
  token: string;
  file: string;
  name: string;
  platform: string;
  sourceUrl: string;
  start: string;
  end: string;
  format: string;
  height: number | null;
  createdAt: string;
  expiresAt: string;
  available: boolean;
  size: number | null;
  fileDownloads: number;
  upload: boolean;
  share: ShareRow | null;
}

export interface ClipRow extends HistoryRow {
  userId: string;
  userName: string;
}

export interface AllClips {
  rows: ClipRow[];
  total: number;
  pages: number;
  page: number;
}

export interface DownloadHistory {
  rows: HistoryRow[];
  total: number;
  pages: number;
  page: number;
}

export const EMPTY_HISTORY: DownloadHistory = { rows: [], total: 0, pages: 1, page: 0 };

export function pageFrom(params: URLSearchParams) {
  const page = Number(params.get("page"));
  return Number.isSafeInteger(page) && page > 0 ? page : 0;
}

export async function userHistory(owner: string, wanted: number): Promise<DownloadHistory> {
  const [{ total }] = await db()
    .select({ total: count() })
    .from(downloads)
    .where(eq(downloads.userId, owner));
  const pages = Math.max(1, Math.ceil(total / HISTORY_PAGE));
  const page = Math.min(wanted, pages - 1);
  const rows = await db()
    .select()
    .from(downloads)
    .where(eq(downloads.userId, owner))
    .orderBy(desc(downloads.createdAt), desc(downloads.token))
    .limit(HISTORY_PAGE)
    .offset(page * HISTORY_PAGE);

  return {
    total,
    pages,
    page,
    rows: await withShares(rows.map(historyRow)),
  };
}

async function withShares<T extends HistoryRow>(rows: T[]): Promise<T[]> {
  const found = await sharesFor(rows.map((row) => row.token));
  return rows.map((row) => ({ ...row, share: found.get(row.token) ?? null }));
}

function historyRow(row: typeof downloads.$inferSelect): HistoryRow {
  const file = path.basename(row.file);
  const stat =
    row.expiresAt > new Date()
      ? fs.statSync(path.join(DOWNLOAD_DIR, file), { throwIfNoEntry: false })
      : undefined;
  const platform = parseLink(row.sourceUrl)?.platform;
  return {
    token: row.token,
    file,
    name: displayName(row.userId, file),
    platform: platform ? platformLabel(platform) : isUploadSource(row.sourceUrl) ? "Upload" : "Unknown",
    sourceUrl: row.sourceUrl,
    start: row.startTime,
    end: row.endTime,
    format: row.format,
    height: row.height ?? heightFromName(file),
    createdAt: row.createdAt.toISOString(),
    expiresAt: row.expiresAt.toISOString(),
    available: !!stat,
    size: stat?.size ?? null,
    fileDownloads: row.fileDownloads,
    upload: isUploadSource(row.sourceUrl),
    share: null,
  };
}

const CLIP_ORDER = {
  newest: [desc(downloads.createdAt)],
  oldest: [asc(downloads.createdAt)],
  user: [asc(users.name), desc(downloads.createdAt)],
  downloads: [desc(downloads.fileDownloads), desc(downloads.createdAt)],
};

export async function allClips(params: URLSearchParams): Promise<AllClips> {
  const wanted = pageFrom(params);
  const sort = params.get("sort") ?? "";
  const order = Object.hasOwn(CLIP_ORDER, sort) ? CLIP_ORDER[sort as keyof typeof CLIP_ORDER] : CLIP_ORDER.newest;
  const query = (params.get("q") ?? "").trim().slice(0, 200);
  const pattern = `%${query.replace(/[\\%_]/g, "\\$&")}%`;
  const matches = query
    ? or(
        like(users.name, pattern),
        like(users.id, pattern),
        like(downloads.file, pattern),
        like(downloads.sourceUrl, pattern),
      )
    : undefined;

  const [{ total }] = await db()
    .select({ total: count() })
    .from(downloads)
    .innerJoin(users, eq(users.id, downloads.userId))
    .where(matches);
  const pages = Math.max(1, Math.ceil(total / ALL_CLIPS_PAGE));
  const page = Math.min(wanted, pages - 1);
  const rows = await db()
    .select({ download: downloads, userName: users.name })
    .from(downloads)
    .innerJoin(users, eq(users.id, downloads.userId))
    .where(matches)
    .orderBy(...order, desc(downloads.token))
    .limit(ALL_CLIPS_PAGE)
    .offset(page * ALL_CLIPS_PAGE);

  return {
    total,
    pages,
    page,
    rows: await withShares(
      rows.map(({ download, userName }) => ({ ...historyRow(download), userId: download.userId, userName })),
    ),
  };
}

/**
 * Deletes a download now. The file goes; the row stays as history, marked
 * expired. Returns false for an unknown token, someone else's, or one already gone.
 */
export async function deleteLink(token: string, owner: string) {
  const now = new Date();
  const [row] = await db()
    .select()
    .from(downloads)
    .where(
      and(
        eq(downloads.token, token),
        eq(downloads.userId, owner),
        gt(downloads.expiresAt, now),
      ),
    );
  if (!row) return false;

  const file = path.basename(row.file);
  fs.rmSync(path.join(DOWNLOAD_DIR, file), { force: true });
  await db().update(downloads).set({ expiresAt: now }).where(eq(downloads.token, token));
  console.log(`> Deleted download: ${file}`);
  return true;
}

/**
 * Deletes downloaded files older than the retention period. Their rows stay as history.
 * It goes by file age and the current setting, so shortening the retention also
 * removes files made under the longer one.
 */
export async function sweepExpired() {
  if (!fs.existsSync(DOWNLOAD_DIR)) return;

  const cutoff = Date.now() - (await retentionMs());

  for (const name of fs.readdirSync(DOWNLOAD_DIR)) {
    if (name.startsWith(".")) continue;
    const filePath = path.join(DOWNLOAD_DIR, name);
    try {
      const stat = fs.statSync(filePath);
      if (stat.isFile() && stat.mtimeMs < cutoff) {
        fs.unlinkSync(filePath);
        console.log(`> Swept expired file: ${name}`);
      }
    } catch {
      // File vanished mid-sweep; nothing to do.
    }
  }
}
