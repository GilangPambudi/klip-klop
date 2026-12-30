import { NextRequest, NextResponse } from "next/server";
import { countView, liveShare } from "@/lib/db/shares";
import { gate } from "@/lib/gate";

export async function POST(req: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const { ip, denied } = await gate(req, { needAccount: false });
  if (denied) return denied;
  const share = await liveShare((await params).code.toLowerCase());
  if (!share) return NextResponse.json({ error: "This clip has ended" }, { status: 404 });
  try {
    const counted = await countView(share.id, ip);
    return NextResponse.json({ views: share.views + (counted ? 1 : 0) });
  } catch (error) {
    console.error("Could not count a view:", error);
    return NextResponse.json({ views: share.views });
  }
}
