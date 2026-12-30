import { NextRequest, NextResponse } from "next/server";
import { currentAdmin } from "@/auth";
import { validateSetting } from "@/lib/db/settings";
import { resolveAddress, storageState } from "@/lib/storage";

export async function POST(req: NextRequest) {
  if (!(await currentAdmin())) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const url = typeof body.url === "string" ? validateSetting("storage_url", body.url) : null;
  const token = typeof body.token === "string" ? validateSetting("storage_token", body.token) : null;
  if (!url || !token) {
    return NextResponse.json({ error: "Pick a device and enter its token first" }, { status: 400 });
  }
  const resolved = await resolveAddress(url);
  if (!resolved) return NextResponse.json({ error: "That proxy no longer exists" }, { status: 400 });
  return NextResponse.json(await storageState({ url: resolved, token }));
}
