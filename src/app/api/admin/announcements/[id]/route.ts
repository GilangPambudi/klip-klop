import { NextRequest, NextResponse } from "next/server";
import { currentAdmin } from "@/auth";
import { listAnnouncements, setAnnouncementActive } from "@/lib/db/announcements";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, { params }: Params) {
  const id = Number((await params).id);
  if (!(await currentAdmin()) || !Number.isInteger(id)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const input = await req.json().catch(() => null);
  if (typeof input?.active !== "boolean") {
    return NextResponse.json({ error: "active must be true or false" }, { status: 400 });
  }
  await setAnnouncementActive(id, input.active);
  return NextResponse.json(await listAnnouncements());
}
