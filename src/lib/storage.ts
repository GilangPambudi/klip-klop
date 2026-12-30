import crypto from "crypto";
import fs from "fs";
import http from "http";
import https from "https";
import { Transform } from "stream";
import { pipeline } from "stream/promises";
import { eq, inArray } from "drizzle-orm";
import { db } from "./db/index.ts";
import { config, proxies } from "./db/schema.ts";
import { proxyIdFrom, storageUrlForProxy } from "./storage-address.ts";
import type { StorageState } from "./share-types.ts";

const CONNECT_TIMEOUT_MS = 5_000;
const IDLE_TIMEOUT_MS = 60_000;

export type StorageFailure = "offline" | "token" | "node" | "full" | "missing" | "broken" | "unset";

const FAILURE_TEXT: Record<StorageFailure, string> = {
  offline: "Couldn't reach storage. Your clip is still here, so you can try again later.",
  token: "Storage refused the token. Check it in Config.",
  node: "Storage doesn't allow this server. Allow it in Protol.",
  full: "Storage is full. Delete a shared clip or raise the limit in Protol.",
  missing: "The file is missing from storage.",
  broken: "Sending stopped. Try again.",
  unset: "Storage is not set up.",
};

export class StorageError extends Error {
  kind: StorageFailure;
  constructor(kind: StorageFailure) {
    super(FAILURE_TEXT[kind]);
    this.kind = kind;
  }
}

interface Target {
  url: string;
  token: string;
}

export async function resolveAddress(address: string) {
  const proxyId = proxyIdFrom(address);
  if (proxyId === null) return address.replace(/\/+$/, "") || null;
  const [proxy] = await db().select({ url: proxies.url }).from(proxies).where(eq(proxies.id, proxyId));
  return proxy ? storageUrlForProxy(proxy.url) : null;
}

export async function storageTarget(): Promise<Target | null> {
  try {
    const rows = await db().select().from(config).where(inArray(config.name, ["storage_url", "storage_token"]));
    const values = Object.fromEntries(rows.map((r) => [r.name, r.value]));
    const url = await resolveAddress(values.storage_url ?? "");
    return url && values.storage_token ? { url, token: values.storage_token } : null;
  } catch {
    return null;
  }
}

async function needTarget() {
  const target = await storageTarget();
  if (!target) throw new StorageError("unset");
  return target;
}

function failureFor(status: number): StorageFailure {
  if (status === 401) return "token";
  if (status === 403) return "node";
  if (status === 404) return "missing";
  if (status === 507) return "full";
  if (status === 503) return "offline";
  return "broken";
}

async function request(
  target: Target,
  path: string,
  { method = "GET", headers = {}, signal }: { method?: string; headers?: Record<string, string>; signal?: AbortSignal } = {},
) {
  const control = new AbortController();
  const timer = setTimeout(() => control.abort(), CONNECT_TIMEOUT_MS);
  const signals = signal ? [control.signal, signal] : [control.signal];
  try {
    return await fetch(`${target.url}${path}`, {
      method,
      headers: { ...headers, Authorization: `Bearer ${target.token}` },
      signal: AbortSignal.any(signals),
      cache: "no-store",
      redirect: "error",
    });
  } catch {
    throw new StorageError("offline");
  } finally {
    clearTimeout(timer);
  }
}

async function expectOk(res: Response) {
  if (res.ok) return res;
  await res.body?.cancel().catch(() => {});
  throw new StorageError(failureFor(res.status));
}

const expiryHeader = (expiresAt: Date | null) => String(expiresAt ? Math.ceil(expiresAt.getTime() / 1000) : 0);

export async function storageStat(target: Target) {
  const res = await expectOk(await request(target, "/stat"));
  const stat = (await res.json()) as { used: number; limit: number; free: number; count: number };
  return { used: Number(stat.used) || 0, limit: Number(stat.limit) || 0, count: Number(stat.count) || 0 };
}

export async function storageState(candidate?: Target): Promise<StorageState> {
  const target = candidate ?? (await storageTarget());
  const empty = { used: 0, limit: 0, count: 0 };
  if (!target) return { configured: false, online: false, ...empty, error: FAILURE_TEXT.unset };
  try {
    return { configured: true, online: true, ...(await storageStat(target)), error: null };
  } catch (error) {
    const kind = error instanceof StorageError ? error.kind : "broken";
    const text = kind === "offline" ? "Couldn't reach storage at that address." : FAILURE_TEXT[kind];
    return { configured: true, online: false, ...empty, error: text };
  }
}

export async function storageRead(key: string, headers: Record<string, string>, signal?: AbortSignal) {
  return expectRead(await request(await needTarget(), `/o/${key}`, { headers, signal }));
}

async function expectRead(res: Response) {
  return res.status === 416 ? res : expectOk(res);
}

export async function storageDelete(key: string) {
  await expectOk(await request(await needTarget(), `/o/${key}`, { method: "DELETE" }));
}

export async function storageUpdate(key: string, title: string, expiresAt: Date | null) {
  await expectOk(
    await request(await needTarget(), `/o/${key}`, {
      method: "PATCH",
      headers: { "X-Name": encodeURIComponent(title), "X-Expires-At": expiryHeader(expiresAt) },
    }),
  );
}

interface PutOptions {
  key: string;
  filePath: string;
  title: string;
  expiresAt: Date | null;
  onProgress: (sent: number, total: number) => void;
}

export async function storagePut(options: PutOptions) {
  const target = await needTarget();
  const { used, limit } = await storageStat(target);
  if (used + fs.statSync(options.filePath).size > limit) throw new StorageError("full");
  try {
    return await sendFile(target, options);
  } catch (error) {
    if (!(error instanceof StorageError) || error.kind !== "broken") throw error;
    return sendFile(target, options);
  }
}

async function sendFile(target: Target, { key, filePath, title, expiresAt, onProgress }: PutOptions) {
  const size = fs.statSync(filePath).size;
  const url = new URL(`${target.url}/o/${key}`);
  const hash = crypto.createHash("sha256");
  const startedAt = Date.now();
  let sent = 0;

  const req = (url.protocol === "https:" ? https : http).request(url, {
    method: "PUT",
    agent: false,
    headers: {
      Authorization: `Bearer ${target.token}`,
      "Content-Type": "video/mp4",
      "Content-Length": size,
      "X-Name": encodeURIComponent(title),
      "X-Expires-At": expiryHeader(expiresAt),
    },
  });
  req.setTimeout(IDLE_TIMEOUT_MS, () => req.destroy(new Error("storage is silent")));

  const answer = new Promise<{ status: number; body: string }>((resolve, reject) => {
    req.on("error", reject);
    req.on("response", (res) => {
      let body = "";
      res.setEncoding("utf8");
      res.on("data", (chunk: string) => (body += chunk));
      res.on("end", () => resolve({ status: res.statusCode ?? 0, body }));
      res.on("error", reject);
    });
  });
  answer.catch(() => {});

  const meter = new Transform({
    transform(chunk: Buffer, _encoding, done) {
      hash.update(chunk);
      sent += chunk.length;
      onProgress(sent, size);
      done(null, chunk);
    },
  });

  const sending = pipeline(fs.createReadStream(filePath, { highWaterMark: 256 * 1024 }), meter, req);
  sending.catch(() => {});

  let result: { status: number; body: string };
  try {
    result = await answer;
  } catch (error) {
    console.error(`Storage: sending broke after ${sent} of ${size} bytes in ${Date.now() - startedAt} ms:`, error);
    throw new StorageError("broken");
  }
  if (result.status !== 201) {
    console.error(`Storage: answered ${result.status} after ${sent} of ${size} bytes: ${result.body.slice(0, 200).trim()}`);
    req.destroy();
    const kind = failureFor(result.status);
    throw new StorageError(kind === "missing" ? "broken" : kind);
  }
  await sending.catch(() => {});

  const sha256 = hash.digest("hex");
  const saved = JSON.parse(result.body) as { size?: number; sha256?: string };
  if (sent !== size || saved.size !== size || saved.sha256 !== sha256) {
    await storageDelete(key).catch(() => {});
    throw new Error("The copy on storage didn't match. Try again.");
  }
  return { size, sha256 };
}
