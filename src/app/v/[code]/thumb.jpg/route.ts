import fs from "fs";
import { NextRequest, NextResponse } from "next/server";
import { liveShare } from "@/lib/db/shares";
import { gate } from "@/lib/gate";
import { thumbPath } from "@/lib/shares";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const { denied } = await gate(req, { needAccount: false });
  if (denied) return denied;

  const share = await liveShare((await params).code.toLowerCase());
  const filePath = share && thumbPath(share.storageKey);
  if (!filePath || !fs.existsSync(filePath)) return new NextResponse("Not found", { status: 404 });
  return new Response(new Uint8Array(fs.readFileSync(filePath)), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=300", "X-Robots-Tag": "noindex" },
  });
}
