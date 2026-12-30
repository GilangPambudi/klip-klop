import { NextRequest, NextResponse } from "next/server";
import { codeTaken } from "@/lib/db/shares";
import { idFrom, shareGate } from "@/lib/share-gate";
import { MESSAGES, randomCode, validCode } from "@/lib/share-rules";

export async function GET(req: NextRequest) {
  const access = await shareGate(req);
  if (access.denied) return access.denied;

  const code = req.nextUrl.searchParams.get("code");
  if (code === null) {
    for (let tries = 0; tries < 5; tries++) {
      const fresh = randomCode();
      if (!(await codeTaken(fresh))) return NextResponse.json({ code: fresh, available: true, reason: null });
    }
    return NextResponse.json({ error: "Could not make a link" }, { status: 500 });
  }

  if (!validCode(code)) return NextResponse.json({ code, available: false, reason: MESSAGES.codeInvalid });
  const except = idFrom(req.nextUrl.searchParams.get("except") ?? "") ?? undefined;
  const taken = await codeTaken(code, except);
  return NextResponse.json({ code, available: !taken, reason: taken ? MESSAGES.codeTaken : null });
}
