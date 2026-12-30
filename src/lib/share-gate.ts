import { NextRequest, NextResponse } from "next/server";
import { gate, type Account } from "./gate";
import { MESSAGES } from "./share-rules";
import { ShareError } from "./shares";
import { StorageError } from "./storage";
import type { SiteConfig } from "./db/config";

type Allowed = { account: Account; config: SiteConfig; ip: string; denied: null };
type Refused = { denied: NextResponse };

export async function shareGate(req: NextRequest): Promise<Allowed | Refused> {
  const { account, config, ip, denied } = await gate(req);
  if (denied) return { denied };
  if (!account) return { denied: NextResponse.json({ error: "Log in first" }, { status: 401 }) };
  if (account.banned || !account.canShare) {
    return { denied: NextResponse.json({ error: MESSAGES.notAllowed, notAllowed: true }, { status: 403 }) };
  }
  return { account, config, ip, denied: null };
}

export function shareFailure(error: unknown, fallback: string) {
  if (error instanceof ShareError) {
    return NextResponse.json({ error: error.message, field: error.field }, { status: error.status });
  }
  if (error instanceof StorageError) {
    return NextResponse.json({ error: error.message, field: null }, { status: error.kind === "full" ? 507 : 503 });
  }
  console.error(`${fallback}:`, error);
  return NextResponse.json({ error: fallback, field: null }, { status: 500 });
}

export function idFrom(raw: string) {
  const id = Number(raw);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}
