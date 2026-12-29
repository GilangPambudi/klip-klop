import { NextRequest, NextResponse } from "next/server";
import { currentAdmin } from "@/auth";
import { pageFrom, userHistory } from "@/lib/links";

type Params = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, { params }: Params) {
  if (!(await currentAdmin())) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const id = decodeURIComponent((await params).id);
  return NextResponse.json(await userHistory(id, pageFrom(req.nextUrl.searchParams)));
}
