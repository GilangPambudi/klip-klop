import { NextRequest, NextResponse } from "next/server";
import { ownShare, shareRow } from "@/lib/db/shares";
import { idFrom, shareFailure, shareGate } from "@/lib/share-gate";
import { cleanTitle, expiryFor, MESSAGES, validCode } from "@/lib/share-rules";
import { cancelShare, editShare, endShare, shareProgress } from "@/lib/shares";

type Params = { params: Promise<{ id: string }> };

const notFound = () => NextResponse.json({ error: "Shared clip not found", field: null }, { status: 404 });
const refuse = (error: string, field: string) => NextResponse.json({ error, field }, { status: 400 });

export async function GET(req: NextRequest, { params }: Params) {
  const access = await shareGate(req);
  if (access.denied) return access.denied;
  const id = idFrom((await params).id);
  const progress = id && (await shareProgress(id, access.account.id));
  return progress ? NextResponse.json(progress) : notFound();
}

export async function PATCH(req: NextRequest, { params }: Params) {
  const access = await shareGate(req);
  if (access.denied) return access.denied;
  const id = idFrom((await params).id);
  const share = id && (await ownShare(id, access.account.id));
  if (!share || shareRow(share).status === "ended" || share.status === "moving") return notFound();

  const body = await req.json().catch(() => ({}));
  const changes: Parameters<typeof editShare>[1] = {};
  if (body.title !== undefined) {
    changes.title = cleanTitle(body.title);
    if (!changes.title) return refuse(MESSAGES.titleMissing, "title");
  }
  if (body.code !== undefined) {
    if (typeof body.code !== "string" || !validCode(body.code)) return refuse(MESSAGES.codeInvalid, "code");
    changes.code = body.code;
  }
  if (body.keep !== undefined) {
    const expiresAt = typeof body.keep === "string" ? expiryFor(body.keep) : undefined;
    if (expiresAt === undefined) return refuse(MESSAGES.keepInvalid, "keep");
    changes.expiresAt = expiresAt;
  }
  if (typeof body.allowDownload === "boolean") changes.allowDownload = body.allowDownload;

  try {
    return NextResponse.json(await editShare(share, changes));
  } catch (error) {
    return shareFailure(error, "Could not save the changes");
  }
}

export async function DELETE(req: NextRequest, { params }: Params) {
  const access = await shareGate(req);
  if (access.denied) return access.denied;
  const id = idFrom((await params).id);
  if (!id) return notFound();
  if (req.nextUrl.searchParams.has("cancel")) {
    if (cancelShare(id, access.account.id)) return NextResponse.json({ success: true, pending: false });
    return NextResponse.json({ error: "Too late to cancel. The clip is already being sent.", field: null }, { status: 409 });
  }

  const share = await ownShare(id, access.account.id);
  if (!share || share.status === "ended") return notFound();
  if (share.status === "moving") {
    return NextResponse.json({ error: "This clip is being sent. Wait for it to finish.", field: null }, { status: 409 });
  }
  try {
    const removed = await endShare(share);
    return NextResponse.json({ success: true, pending: !removed });
  } catch (error) {
    return shareFailure(error, "Could not delete the shared clip");
  }
}
