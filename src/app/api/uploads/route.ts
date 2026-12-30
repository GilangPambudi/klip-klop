import { NextRequest, NextResponse } from "next/server";
import { claimAccount, freeDiskGb, MESSAGES } from "@/lib/guard";
import { shareGate } from "@/lib/share-gate";
import { saveUpload, UploadError } from "@/lib/uploads";

export async function POST(req: NextRequest) {
  const access = await shareGate(req);
  if (access.denied) return access.denied;
  const { account, config } = access;

  if (freeDiskGb() < config.minFreeDiskGb) {
    return NextResponse.json({ error: MESSAGES.lowDisk }, { status: 503 });
  }
  if (!req.body) return NextResponse.json({ error: "No file was sent" }, { status: 400 });

  const release = claimAccount(`upload:${account.id}`);
  if (!release) {
    return NextResponse.json({ error: "You already have an upload running." }, { status: 429 });
  }
  try {
    const length = Number(req.headers.get("content-length"));
    let filename = "";
    try {
      filename = decodeURIComponent(req.headers.get("x-filename") ?? "");
    } catch {}
    return NextResponse.json(
      await saveUpload({
        owner: account.id,
        filename,
        declaredSize: Number.isFinite(length) && length > 0 ? length : null,
        maxMb: config.uploadMaxMb,
        body: req.body,
        signal: req.signal,
      }),
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof UploadError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (!req.signal.aborted) console.error("Upload failed:", error);
    return NextResponse.json({ error: "The upload stopped. Try again." }, { status: 500 });
  } finally {
    release();
  }
}
