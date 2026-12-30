import crypto from "crypto";
import fs from "fs";
import path from "path";
import { Readable, Transform } from "stream";
import { pipeline } from "stream/promises";
import { DOWNLOAD_DIR } from "./downloader";
import { uniqueBase } from "./filenames";
import type { AudioFormat } from "./formats";
import { cutMedia, makeWebMp4, probeMedia } from "./media";
import type { RunOptions } from "./runtime";
import { cleanTitle, uploadSource } from "./share-rules";
import type { UploadInfo } from "./share-types";

const UPLOAD_DIR = path.join(DOWNLOAD_DIR, ".uploads");
const UPLOAD_TTL_MS = 24 * 60 * 60 * 1000;
const PART_TTL_MS = 60 * 60 * 1000;
const CONTAINERS = ["mov", "mp4", "matroska", "webm"];

export class UploadError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

interface UploadMeta {
  owner: string;
  title: string;
  durationMs: number;
  height: number;
  contentType: string;
}

const dataPath = (id: string) => path.join(UPLOAD_DIR, `${id}.video`);
const metaPath = (id: string) => path.join(UPLOAD_DIR, `${id}.json`);

export function tooBig(bytes: number, maxMb: number) {
  return `That file is ${Math.ceil(bytes / 1024 ** 2)} MB. The limit is ${maxMb} MB.`;
}

export function sweepUploads() {
  if (!fs.existsSync(UPLOAD_DIR)) return;
  const now = Date.now();
  for (const name of fs.readdirSync(UPLOAD_DIR)) {
    const filePath = path.join(UPLOAD_DIR, name);
    try {
      const ttl = name.endsWith(".part") ? PART_TTL_MS : UPLOAD_TTL_MS;
      if (now - fs.statSync(filePath).mtimeMs > ttl) fs.unlinkSync(filePath);
    } catch {}
  }
}

interface SaveOptions {
  owner: string;
  filename: string;
  declaredSize: number | null;
  maxMb: number;
  body: ReadableStream<Uint8Array>;
  signal: AbortSignal;
}

export async function saveUpload({ owner, filename, declaredSize, maxMb, body, signal }: SaveOptions): Promise<UploadInfo> {
  const max = maxMb * 1024 ** 2;
  if (declaredSize !== null && declaredSize > max) throw new UploadError(tooBig(declaredSize, maxMb), 413);

  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  sweepUploads();

  const id = crypto.randomBytes(16).toString("hex");
  const part = path.join(UPLOAD_DIR, `${id}.part`);
  let size = 0;
  const limiter = new Transform({
    transform(chunk: Buffer, _encoding, done) {
      size += chunk.length;
      if (size > max) done(new UploadError(tooBig(size, maxMb), 413));
      else done(null, chunk);
    },
  });

  try {
    await pipeline(
      Readable.fromWeb(body as Parameters<typeof Readable.fromWeb>[0]),
      limiter,
      fs.createWriteStream(part, { mode: 0o600 }),
      { signal },
    );
    const info = await probeMedia(part, { signal }).catch(() => null);
    if (!info || !CONTAINERS.some((name) => info.container.split(",").includes(name))) {
      throw new UploadError("That file isn't a video we can read.", 415);
    }
    const title = cleanTitle(filename.replace(/\.[^.]+$/, "")) || "Uploaded video";
    const meta: UploadMeta = {
      owner,
      title,
      durationMs: info.durationMs,
      height: info.height,
      contentType: info.container.includes("webm") && /^(vp8|vp9|av1)$/.test(info.videoCodec) ? "video/webm" : "video/mp4",
    };
    fs.writeFileSync(metaPath(id), JSON.stringify(meta), { mode: 0o600 });
    fs.renameSync(part, dataPath(id));
    return {
      id,
      url: uploadSource(id),
      title,
      duration: info.durationMs / 1000,
      heights: heightsFor(info.height),
      previewUrl: `/api/uploads/${id}`,
    };
  } catch (error) {
    fs.rmSync(part, { force: true });
    fs.rmSync(metaPath(id), { force: true });
    throw error;
  }
}

function heightsFor(height: number) {
  return [height, ...[1080, 720, 480].filter((h) => h < height)];
}

export function findUpload(id: string, owner: string) {
  if (!/^[a-f0-9]{32}$/.test(id)) return null;
  try {
    const meta = JSON.parse(fs.readFileSync(metaPath(id), "utf8")) as UploadMeta;
    if (meta.owner !== owner || !fs.existsSync(dataPath(id))) return null;
    return { ...meta, filePath: dataPath(id) };
  } catch {
    return null;
  }
}

export function keepUploadFresh(id: string) {
  const now = new Date();
  for (const filePath of [dataPath(id), metaPath(id)]) {
    try {
      fs.utimesSync(filePath, now, now);
    } catch {}
  }
}

interface ClipUploadOptions {
  source: string;
  owner: string;
  filename: string;
  startSec: number;
  endSec: number;
  height?: number;
  audio?: AudioFormat;
  run?: RunOptions;
}

export async function clipUpload({ source, owner, filename, startSec, endSec, height, audio, run }: ClipUploadOptions) {
  fs.mkdirSync(DOWNLOAD_DIR, { recursive: true });
  const base = uniqueBase(owner, filename, fs.readdirSync(DOWNLOAD_DIR));
  const file = `${base}.${audio ?? "mp4"}`;
  const target = path.join(DOWNLOAD_DIR, file);
  try {
    const info = await probeMedia(source, run);
    const wholeVideo = info && !audio && startSec === 0 && endSec === 0 && (!height || height >= info.height);
    if (wholeVideo) await makeWebMp4(source, target, info, run);
    else await cutMedia({ source, target, startSec, endSec, height, audio, run });
  } catch (error) {
    fs.rmSync(target, { force: true });
    throw error;
  }
  return file;
}
