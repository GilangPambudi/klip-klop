import { NextRequest, NextResponse } from "next/server";
import { currentAdmin } from "@/auth";
import { readAnnouncementInput } from "@/lib/announcement-input";
import { getAccount } from "@/lib/db/accounts";
import { createAnnouncement, listAnnouncements } from "@/lib/db/announcements";

const notFound = () => NextResponse.json({ error: "Not found" }, { status: 404 });

export async function GET() {
  if (!(await currentAdmin())) return notFound();
  return NextResponse.json(await listAnnouncements());
}

export async function POST(req: NextRequest) {
  if (!(await currentAdmin())) return notFound();

  const input = readAnnouncementInput(await req.json().catch(() => null));
  if ("error" in input) return NextResponse.json(input, { status: 400 });
  if (input.userId !== null && !(await getAccount(input.userId))) {
    return NextResponse.json({ error: "This user does not exist" }, { status: 400 });
  }

  const credited = await createAnnouncement(input);
  return NextResponse.json({ credited, ...(await listAnnouncements()) });
}
