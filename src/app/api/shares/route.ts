import { NextRequest, NextResponse } from "next/server";
import { logEvent } from "@/lib/db/events";
import { listShares } from "@/lib/db/shares";
import { pageFrom } from "@/lib/links";
import { shareFailure, shareGate } from "@/lib/share-gate";
import { cleanTitle, expiryFor, MESSAGES, validCode } from "@/lib/share-rules";
import { startShare } from "@/lib/shares";

const refuse = (error: string, field: string | null = null) =>
  NextResponse.json({ error, field }, { status: 400 });

export async function GET(req: NextRequest) {
  const access = await shareGate(req);
  if (access.denied) return access.denied;
  try {
    return NextResponse.json(await listShares(access.account.id, pageFrom(req.nextUrl.searchParams)));
  } catch (error) {
    return shareFailure(error, "Could not read your shared clips");
  }
}

export async function POST(req: NextRequest) {
  const access = await shareGate(req);
  if (access.denied) return access.denied;

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return refuse("Invalid body");
  const title = cleanTitle(body.title);
  if (!title) return refuse(MESSAGES.titleMissing, "title");
  if (typeof body.code !== "string" || !validCode(body.code)) return refuse(MESSAGES.codeInvalid, "code");
  const expiresAt = typeof body.keep === "string" ? expiryFor(body.keep) : undefined;
  if (expiresAt === undefined) return refuse(MESSAGES.keepInvalid, "keep");
  if (typeof body.token !== "string" || !body.token) return refuse("Missing token");

  try {
    const id = await startShare({
      owner: access.account.id,
      token: body.token,
      title,
      code: body.code,
      expiresAt,
      allowDownload: body.allowDownload !== false,
    });
    await logEvent("share", access.ip, access.account.id, body.code);
    return NextResponse.json({ id }, { status: 202 });
  } catch (error) {
    return shareFailure(error, "Could not share the clip");
  }
}
