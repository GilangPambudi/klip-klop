import { NextRequest, NextResponse } from "next/server";
import { shareGate } from "@/lib/share-gate";
import { storageState } from "@/lib/storage";

export async function GET(req: NextRequest) {
  const access = await shareGate(req);
  if (access.denied) return access.denied;
  return NextResponse.json(await storageState());
}
