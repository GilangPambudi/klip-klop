import crypto from "crypto";
import fs from "fs";
import path from "path";
import { DOWNLOAD_DIR } from "./downloader";
import { expireLink, forgetLink, ownLink, recordUploadShare } from "./links";
import { makePreviewClip, makeThumbnail, makeWebMp4, probeMedia } from "./media";
import { STOPPED_CANCELLED } from "./runtime";
import { MESSAGES, uploadIdFrom } from "./share-rules";
import type { ShareProgress, ShareStage } from "./share-types";
import { storageDelete, StorageError, storagePut, storageStat, storageTarget, storageUpdate } from "./storage";
import {
  changeCode,
  codeTaken,
  expiredShares,
  failInterruptedShares,
  forgetOldCodes,
  insertShare,
  isDuplicate,
  ownShare,
  purgeQueue,
  shareRow,
  sweepViews,
  updateShare,
  type Share,
} from "./db/shares";
import { findUpload, keepUploadFresh, sweepUploads } from "./uploads";

const WORK_DIR = path.join(DOWNLOAD_DIR, ".share");
const THUMB_DIR = path.join(DOWNLOAD_DIR, ".thumbs");
const JOB_TTL_MS = 60 * 60 * 1000;
const SWEEP_MS = 10 * 60 * 1000;

export const thumbPath = (key: string) => path.join(THUMB_DIR, `${path.basename(key)}.jpg`);
const previewClipPath = (key: string) => path.join(THUMB_DIR, `${path.basename(key)}.mp4`);

function forgetPreviews(key: string) {
  fs.rmSync(thumbPath(key), { force: true });
  fs.rmSync(previewClipPath(key), { force: true });
}

export async function previewClip({ storageKey, width, height }: Pick<Share, "storageKey" | "width" | "height">) {
  const target = previewClipPath(storageKey);
  if (fs.existsSync(target)) return target;
  const image = thumbPath(storageKey);
  if (!fs.existsSync(image)) return null;
  const draft = `${target}.${crypto.randomUUID()}`;
  try {
    await makePreviewClip(image, draft, width, height);
    fs.renameSync(draft, target);
    return target;
  } catch (error) {
    fs.rmSync(draft, { force: true });
    console.error("Could not make a link preview clip:", error);
    return null;
  }
}

interface Job {
  owner: string;
  token: string;
  stage: ShareStage;
  percent: number;
  error: string | null;
  abort: AbortController;
  endedAt: number | null;
}

interface ShareState {
  jobs: Map<number, Job>;
  busyTokens: Set<string>;
  sending: Promise<unknown>;
  timer: ReturnType<typeof setInterval> | null;
}

const globalShares = globalThis as typeof globalThis & { __klipKlopShares?: ShareState };
const state: ShareState = (globalShares.__klipKlopShares ??= {
  jobs: new Map(),
  busyTokens: new Set(),
  sending: Promise.resolve(),
  timer: null,
});

export class ShareError extends Error {
  status: number;
  field: "code" | null;
  constructor(message: string, status: number, field: "code" | null = null) {
    super(message);
    this.status = status;
    this.field = field;
  }
}

interface NewShare {
  owner: string;
  token: string;
  title: string;
  code: string;
  expiresAt: Date | null;
  allowDownload: boolean;
}

export async function startShare({ owner, token, title, code, expiresAt, allowDownload }: NewShare) {
  const uploadId = uploadIdFrom(token);
  const upload = uploadId ? findUpload(uploadId, owner) : null;
  if (uploadId && !upload) throw new ShareError("That upload is gone. Upload the file again.", 404);
  const clip = upload ?? (await ownLink(token, owner));
  if (!clip) throw new ShareError("That clip is no longer on the server.", 404);
  if ("format" in clip && clip.format !== "mp4") throw new ShareError(MESSAGES.onlyVideo, 400);
  if (uploadId) keepUploadFresh(uploadId);
  if (state.busyTokens.has(token)) throw new ShareError("This clip is already being shared.", 409);
  state.busyTokens.add(token);

  try {
    const target = await storageTarget();
    if (!target) throw new ShareError(MESSAGES.notSetUp, 503);
    const { used, limit } = await storageStat(target);
    if (used + fs.statSync(clip.filePath).size > limit) throw new StorageError("full");

    await endExpired();
    if (await codeTaken(code)) throw new ShareError(MESSAGES.codeTaken, 409, "code");

    const key = crypto.randomBytes(18).toString("base64url");
    const downloadToken = upload ? await recordUploadShare(owner, token, title, upload.height) : token;
    let id: number;
    try {
      id = await insertShare({
        code,
        activeCode: code,
        userId: owner,
        downloadToken,
        title,
        storageKey: key,
        allowDownload,
        status: "moving",
        createdAt: new Date(),
        expiresAt,
      });
    } catch (error) {
      if (upload) await forgetLink(downloadToken).catch(() => {});
      if (isDuplicate(error)) throw new ShareError("That link was just taken. Pick another.", 409, "code");
      throw error;
    }

    for (const [old, job] of state.jobs) {
      if (job.endedAt !== null && Date.now() - job.endedAt > JOB_TTL_MS) state.jobs.delete(old);
    }
    const job: Job = { owner, token, stage: "preparing", percent: 0, error: null, abort: new AbortController(), endedAt: null };
    state.jobs.set(id, job);
    void runShare(id, job, { key, title, expiresAt, filePath: clip.filePath, uploadRecord: upload ? downloadToken : null });
    return id;
  } catch (error) {
    state.busyTokens.delete(token);
    throw error;
  }
}

interface RunOptions {
  key: string;
  title: string;
  expiresAt: Date | null;
  filePath: string;
  uploadRecord: string | null;
}

async function runShare(
  id: number,
  job: Job,
  { key, title, expiresAt, filePath, uploadRecord }: RunOptions,
) {
  const ready = path.join(WORK_DIR, `${key}.mp4`);
  let reachedStorage = false;
  try {
    fs.mkdirSync(WORK_DIR, { recursive: true });
    fs.mkdirSync(THUMB_DIR, { recursive: true });
    const run = { signal: job.abort.signal };
    const info = await probeMedia(filePath, run);
    if (!info) throw new ShareError(MESSAGES.onlyVideo, 400);
    await makeWebMp4(filePath, ready, info, run);
    const final = (await probeMedia(ready, run)) ?? info;
    await makeThumbnail(ready, thumbPath(key), final.durationMs, run);
    await previewClip({ storageKey: key, width: final.width, height: final.height });

    job.stage = "waiting";
    const turn = state.sending.then(async () => {
      if (job.abort.signal.aborted) throw new Error(STOPPED_CANCELLED);
      job.stage = "sending";
      reachedStorage = true;
      return storagePut({
        key,
        filePath: ready,
        title,
        expiresAt,
        onProgress: (sent, total) => {
          job.percent = Math.min(99, Math.floor((sent / total) * 100));
        },
      });
    });
    state.sending = turn.catch(() => {});
    const { size, sha256 } = await turn;

    await updateShare(id, {
      status: "ready",
      size,
      sha256,
      durationMs: final.durationMs,
      width: final.width,
      height: final.height,
    });
    if (uploadRecord === null) {
      await expireLink(job.token).catch((error) => console.error("Could not clean up a shared clip:", error));
    }
    job.percent = 100;
    job.stage = "done";
    console.log(`> Shared: ${id}`);
  } catch (error) {
    if (!job.abort.signal.aborted) console.error("Share failed:", error);
    job.error = describe(error);
    job.stage = "failed";
    forgetPreviews(key);
    if (uploadRecord !== null) await forgetLink(uploadRecord).catch(() => {});
    await updateShare(id, { status: "failed", activeCode: null, purgePending: reachedStorage, endedAt: new Date() }).catch(
      (failure) => console.error("Could not record a failed share:", failure),
    );
  } finally {
    fs.rmSync(ready, { force: true });
    state.busyTokens.delete(job.token);
    job.endedAt = Date.now();
  }
}

function describe(error: unknown) {
  if (error instanceof StorageError || error instanceof ShareError) return error.message;
  const text = error instanceof Error ? error.message : "";
  if (text === STOPPED_CANCELLED || text.startsWith("The copy on storage")) return text;
  return "Could not prepare the video for sharing.";
}

export async function shareProgress(id: number, owner: string): Promise<ShareProgress | null> {
  const job = state.jobs.get(id);
  if (job && job.owner !== owner) return null;
  if (job && job.stage !== "done") {
    return { stage: job.stage, percent: job.percent, error: job.error, codeTaken: false, share: null };
  }
  const share = await ownShare(id, owner);
  if (!share) return null;
  if (share.status === "moving") return { stage: "preparing", percent: 0, error: null, codeTaken: false, share: null };
  return { stage: "done", percent: 100, error: null, codeTaken: false, share: shareRow(share) };
}

interface ShareChanges {
  title?: string;
  code?: string;
  expiresAt?: Date | null;
  allowDownload?: boolean;
}

export async function editShare(share: Share, changes: ShareChanges) {
  const code = changes.code ?? share.code;
  if (code !== share.code) {
    await endExpired();
    if (await codeTaken(code, share.id)) throw new ShareError(MESSAGES.codeTaken, 409, "code");
  }
  const title = changes.title ?? share.title;
  const expiresAt = changes.expiresAt === undefined ? share.expiresAt : changes.expiresAt;
  const expiryChanged = expiresAt?.getTime() !== share.expiresAt?.getTime();
  if (title !== share.title || expiryChanged) {
    try {
      await storageUpdate(share.storageKey, title, expiresAt);
    } catch (error) {
      if (expiryChanged) throw error;
    }
  }
  try {
    const values = {
      title,
      expiresAt,
      ...(changes.allowDownload !== undefined && { allowDownload: changes.allowDownload }),
    };
    if (code !== share.code) await changeCode(share, code, values);
    else await updateShare(share.id, values);
  } catch (error) {
    if (isDuplicate(error)) throw new ShareError(MESSAGES.codeTaken, 409, "code");
    throw error;
  }
  const updated = await ownShare(share.id, share.userId);
  if (!updated) throw new ShareError("Shared clip not found", 404);
  return shareRow(updated);
}

export async function endShare(share: Share) {
  await updateShare(share.id, { status: "ended", activeCode: null, endedAt: new Date(), purgePending: true });
  await forgetOldCodes(share.id);
  forgetPreviews(share.storageKey);
  return purge(share);
}

async function purge(share: Share) {
  try {
    await storageDelete(share.storageKey);
  } catch (error) {
    if (!(error instanceof StorageError) || error.kind !== "missing") return false;
  }
  await updateShare(share.id, { purgePending: false });
  return true;
}

export function cancelShare(id: number, owner: string) {
  const job = state.jobs.get(id);
  if (!job || job.owner !== owner || !["preparing", "waiting"].includes(job.stage)) return false;
  job.abort.abort();
  return true;
}

export async function markMissing(share: Share) {
  if (share.status === "ready") await updateShare(share.id, { status: "missing" });
}

export async function markFound(share: Share) {
  if (share.status === "missing") await updateShare(share.id, { status: "ready" });
}

async function endExpired() {
  for (const share of await expiredShares()) {
    if (share.status !== "moving") await endShare(share);
  }
}

export async function sweepShares() {
  sweepUploads();
  try {
    await endExpired();
    for (const share of await purgeQueue()) {
      if (!(await purge(share))) break;
    }
    await sweepViews();
  } catch (error) {
    console.error("Could not sweep shared clips (is migration 0008 applied?):", error);
  }
}

export async function startShareSweeper() {
  if (state.timer) return;
  state.timer = setInterval(() => void sweepShares(), SWEEP_MS);
  state.timer.unref();
  try {
    if (fs.existsSync(WORK_DIR)) fs.rmSync(WORK_DIR, { recursive: true, force: true });
    await failInterruptedShares();
  } catch (error) {
    console.error("Could not check interrupted shares (is migration 0008 applied?):", error);
  }
  await sweepShares();
}
