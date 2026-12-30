import { NextRequest, NextResponse } from "next/server";
import { rangedFile } from "@/lib/file-response";
import { shareGate } from "@/lib/share-gate";
import { findUpload } from "@/lib/uploads";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const access = await shareGate(req);
  if (access.denied) return access.denied;
  const upload = findUpload((await params).id, access.account.id);
  if (!upload) return new NextResponse("Upload not found or expired", { status: 404 });
  return rangedFile(upload.filePath, req.headers.get("range"), {
    "Content-Type": upload.contentType,
    "Cache-Control": "private, no-store",
  });
}
