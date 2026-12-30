import { NextRequest, NextResponse } from "next/server";
import { liveShare } from "@/lib/db/shares";
import { rangedFile } from "@/lib/file-response";
import { sanitizeFilename } from "@/lib/filenames";
import { gate } from "@/lib/gate";
import { markFound, markMissing, previewClip } from "@/lib/shares";
import { StorageError, storageRead } from "@/lib/storage";

export const dynamic = "force-dynamic";

const PASS_ON = ["content-length", "content-range", "etag", "last-modified"];

export async function GET(req: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const { denied } = await gate(req, { needAccount: false });
  if (denied) return denied;

  const share = await liveShare((await params).code.toLowerCase());
  if (!share) return new NextResponse("This clip has ended", { status: 404 });

  const download = req.nextUrl.searchParams.has("download");
  if (download && !share.allowDownload) {
    return new NextResponse("Downloads are off for this clip", { status: 403 });
  }

  if (!download && !req.headers.has("range") && /discordbot/i.test(req.headers.get("user-agent") ?? "")) {
    const clip = await previewClip(share);
    if (clip) {
      return rangedFile(clip, null, { "Content-Type": "video/mp4", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" });
    }
  }

  const wanted: Record<string, string> = {};
  for (const name of ["range", "if-range"]) {
    const value = req.headers.get(name);
    if (value) wanted[name] = value;
  }

  let upstream: Response;
  try {
    upstream = await storageRead(share.storageKey, wanted, req.signal);
  } catch (error) {
    if (error instanceof StorageError && error.kind === "missing") {
      await markMissing(share).catch(() => {});
      return new NextResponse("The file is missing", { status: 404 });
    }
    return new NextResponse("Storage is offline", { status: 503, headers: { "Retry-After": "30" } });
  }
  await markFound(share).catch(() => {});

  const headers = new Headers({
    "Content-Type": "video/mp4",
    "Accept-Ranges": "bytes",
    "Cache-Control": "no-store",
    "X-Robots-Tag": "noindex",
  });
  for (const name of PASS_ON) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }
  if (download) {
    const name = `${share.title}.mp4`;
    headers.set(
      "Content-Disposition",
      `attachment; filename="${sanitizeFilename(share.title)}.mp4"; filename*=UTF-8''${encodeURIComponent(name).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16)}`)}`,
    );
  }
  return new Response(upstream.body, { status: upstream.status, headers });
}
