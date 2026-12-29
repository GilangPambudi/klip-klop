import { NextRequest, NextResponse } from "next/server";
import { currentAdmin } from "@/auth";
import { allClips } from "@/lib/links";

export async function GET(req: NextRequest) {
  if (!(await currentAdmin())) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(await allClips(req.nextUrl.searchParams));
}
