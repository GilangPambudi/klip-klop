import { NextRequest, NextResponse } from "next/server";
import { markAnnouncementsRead } from "@/lib/db/announcements";
import { gate } from "@/lib/gate";

export async function POST(req: NextRequest) {
  const { account, denied } = await gate(req);
  if (denied) return denied;
  if (!account) return NextResponse.json({ error: "Log in first" }, { status: 401 });

  const { read } = await req.json().catch(() => ({}));
  if (!Array.isArray(read) || !read.every((id) => Number.isInteger(id))) {
    return NextResponse.json({ error: "read must be a list of ids" }, { status: 400 });
  }
  await markAnnouncementsRead(account.id, read);
  return NextResponse.json({ success: true });
}
