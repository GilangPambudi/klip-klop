"use client";

import { useEffect, useState } from "react";
import { Copy, Download, ExternalLink, Pencil, Share2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { CloseFirstItem, DetailDialog } from "@/components/config/DetailDialog";
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Pager } from "@/components/ui/pager";
import {
    canSubmit,
    fieldErrors,
    keepOf,
    ShareFields,
    useCodeCheck,
    type FieldErrors,
    type ShareValues,
} from "@/components/video-editor/ShareFields";
import {
    errorText,
    formatSize,
    isRevoked,
    jsonBody,
    ShareRequestError,
    shortDate,
    timeLeft,
    useShareRequest,
} from "@/components/video-editor/share-client";
import { MESSAGES } from "@/lib/share-rules";
import type { SharePage, ShareRow, StorageState } from "@/lib/share-types";
import { cn } from "@/lib/utils";

interface SharedClipsProps {
    version: number;
    onChanged: () => void;
    onCopy: (url: string) => void;
}

function storageNotice(storage: StorageState | null) {
    if (!storage || storage.online) return null;
    return !storage.error || storage.error.startsWith("Couldn't reach storage") ? MESSAGES.offline : storage.error;
}

export function SharedClips({ version, onChanged, onCopy }: SharedClipsProps) {
    const request = useShareRequest();
    const [page, setPage] = useState(0);
    const [list, setList] = useState<SharePage | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [storage, setStorage] = useState<StorageState | null>(null);
    const [editing, setEditing] = useState<ShareRow | null>(null);
    const [deleting, setDeleting] = useState<ShareRow | null>(null);
    const [detail, setDetail] = useState<ShareRow | null>(null);

    useEffect(() => {
        let live = true;
        request<SharePage>(`/api/shares?page=${page}`)
            .then((data) => {
                if (!live) return;
                setList(data);
                setError(null);
            })
            .catch((failure) => {
                if (live && !isRevoked(failure)) setError(errorText(failure));
            });
        return () => {
            live = false;
        };
    }, [page, version, request]);

    useEffect(() => {
        let live = true;
        request<StorageState>("/api/shares/storage")
            .then((data) => {
                if (live) setStorage(data);
            })
            .catch(() => {});
        return () => {
            live = false;
        };
    }, [version, request]);

    const remove = async (row: ShareRow) => {
        try {
            const data = await request<{ pending: boolean }>(`/api/shares/${row.id}`, { method: "DELETE" });
            toast.success(data.pending ? "Deleted. The file will be removed when storage is back." : "Deleted");
        } catch (failure) {
            if (!isRevoked(failure)) toast.error(errorText(failure));
        }
        onChanged();
    };

    const notice = storageNotice(storage);

    return (
        <>
            {notice && (
                <p role="status" className="mb-3 rounded-base border-2 border-border bg-secondary-background p-3 text-sm animate-in fade-in-0">
                    {notice}
                </p>
            )}
            {error && <p role="alert" className="mb-3 text-sm text-destructive">{error}</p>}

            {!list ? (
                !error && (
                    <div aria-label="Loading" role="status" className="divide-y-2 divide-border">
                        {[0, 1, 2].map((i) => (
                            <div key={i} className="space-y-2 py-4 first:pt-0">
                                <div className="h-5 w-3/4 rounded-base bg-border" />
                                <div className="h-5 w-1/2 rounded-base bg-border" />
                            </div>
                        ))}
                    </div>
                )
            ) : list.total === 0 ? (
                <div data-tab-content className="flex flex-col items-center justify-center py-16 text-center text-muted-foreground">
                    <Share2 className="mb-3 h-10 w-10 opacity-40" />
                    <p className="text-sm">Nothing shared yet. Share a clip to get a link you can watch anywhere.</p>
                </div>
            ) : (
                <div data-tab-content key={list.page} className="divide-y-2 divide-border">
                    {list.rows.map((row) => (
                        <SharedRow key={row.id} row={row} onCopy={onCopy} onOpen={setDetail} />
                    ))}
                    {list.pages > 1 && (
                        <div className="pt-4">
                            <Pager page={list.page} pages={list.pages} total={list.total} onPage={setPage} />
                        </div>
                    )}
                </div>
            )}

            {detail && (
                <SharedDetail
                    key={detail.id}
                    row={detail}
                    onClose={() => setDetail(null)}
                    onCopy={onCopy}
                    onEdit={() => setEditing(detail)}
                    onDelete={() => setDeleting(detail)}
                />
            )}

            <EditDialog share={editing} onClose={() => setEditing(null)} onSaved={onChanged} />

            <AlertDialog open={!!deleting} onOpenChange={(open) => !open && setDeleting(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Delete this shared clip?</AlertDialogTitle>
                        <AlertDialogDescription className="wrap-anywhere">
                            {deleting?.title} will be removed from storage and its link will stop working.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction className={buttonVariants({ variant: "destructive" })} onClick={() => deleting && void remove(deleting)}>
                            <Trash2 /> Delete
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}

const ROW_BUTTON = "w-full gap-1.5 px-1";
interface SharedRowProps {
    row: ShareRow;
    onCopy: (url: string) => void;
    onOpen: (row: ShareRow) => void;
}

function SharedRow({ row, onCopy, onOpen }: SharedRowProps) {
    const ready = row.status === "ready";
    const ended = row.status === "ended";
    const missing = row.status === "missing";
    const opens = ready || missing;
    const endDate = row.endedAt ?? row.expiresAt;

    return (
        <div
            className={cn(
                "-mx-1.5 px-1.5 py-4 text-sm first:-mt-2 first:pt-2",
                opens && "cursor-pointer transition-colors hover:bg-secondary-background",
            )}
            onClick={(event) => opens && !(event.target as Element).closest("a, button") && onOpen(row)}
        >
            <p title={row.title}>
                {opens ? (
                    <button
                        type="button"
                        className="rounded-base text-left font-heading hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                        onClick={() => onOpen(row)}
                    >
                        <span className="line-clamp-2 wrap-anywhere">{row.title}</span>
                    </button>
                ) : (
                    <span className="line-clamp-2 font-heading wrap-anywhere">{row.title}</span>
                )}
            </p>
            <div className="mt-1 flex flex-wrap gap-x-5 text-muted-foreground">
                {ended ? (
                    <span>{endDate ? `Ended ${shortDate(endDate)}` : "Ended"}</span>
                ) : missing ? (
                    <span>File is missing</span>
                ) : (
                    <>
                        <span>{timeLeft(row.expiresAt)}</span>
                        {row.views > 0 && <span>{row.views} {row.views === 1 ? "view" : "views"}</span>}
                        <span>{formatSize(row.size)}</span>
                    </>
                )}
            </div>
            {ready && (
                <div className="mt-2 grid grid-cols-2 gap-2">
                    {row.allowDownload && (
                        <a href={`${row.path}/video?download`} download className={buttonVariants({ variant: "outline", size: "sm", className: ROW_BUTTON })}>
                            <Download /> Download
                        </a>
                    )}
                    <Button size="sm" className={`${ROW_BUTTON} col-start-2`} onClick={() => onCopy(row.path)}>
                        <Copy /> Copy link
                    </Button>
                </div>
            )}
        </div>
    );
}

interface SharedDetailProps {
    row: ShareRow;
    onClose: () => void;
    onCopy: (url: string) => void;
    onEdit: () => void;
    onDelete: () => void;
}

function SharedDetail({ row, onClose, onCopy, onEdit, onDelete }: SharedDetailProps) {
    const ready = row.status === "ready";
    const file: [string, string][] = [["Size", formatSize(row.size)]];
    if (row.width > 0) file.push(["Resolution", `${row.width} × ${row.height}`]);
    file.push(["Link", row.path]);
    const state: [string, string][] = ready
        ? [
              ["Expires", row.expiresAt ? `${shortDate(row.expiresAt)} (${timeLeft(row.expiresAt)})` : "Never"],
              ["Views", String(row.views)],
              ["Download", row.allowDownload ? "Allowed" : "Off"],
          ]
        : [["File", "Missing"]];

    return (
        <DetailDialog
            title={row.title}
            description={`Shared on ${shortDate(row.createdAt)}`}
            groups={[file, state]}
            onClose={onClose}
            menu={
                <>
                    {ready && (
                        <>
                            <DropdownMenuItem asChild>
                                <a href={row.path} target="_blank" rel="noopener noreferrer"><ExternalLink /> Open watch page</a>
                            </DropdownMenuItem>
                            <CloseFirstItem then={onEdit}><Pencil /> Edit</CloseFirstItem>
                            <DropdownMenuSeparator />
                        </>
                    )}
                    <CloseFirstItem variant="destructive" then={onDelete}><Trash2 /> Delete</CloseFirstItem>
                </>
            }
        >
            {ready && (
                <>
                    {row.allowDownload && (
                        <a href={`${row.path}/video?download`} download className={buttonVariants({ variant: "outline" })}>
                            <Download /> Download
                        </a>
                    )}
                    <Button onClick={() => onCopy(row.path)}>
                        <Copy /> Copy link
                    </Button>
                </>
            )}
        </DetailDialog>
    );
}

interface EditDialogProps {
    share: ShareRow | null;
    onClose: () => void;
    onSaved: () => void;
}

function EditDialog({ share, onClose, onSaved }: EditDialogProps) {
    return (
        <AlertDialog open={!!share} onOpenChange={(open) => !open && onClose()}>
            <AlertDialogContent>
                {share && <EditForm key={share.id} share={share} onClose={onClose} onSaved={onSaved} />}
            </AlertDialogContent>
        </AlertDialog>
    );
}

function EditForm({ share, onClose, onSaved }: { share: ShareRow; onClose: () => void; onSaved: () => void }) {
    const request = useShareRequest();
    const [values, setValues] = useState<ShareValues>({
        title: share.title,
        code: share.code,
        choice: "current",
        num: "12",
        unit: "h",
        allowDownload: share.allowDownload,
    });
    const [serverErrors, setServerErrors] = useState<FieldErrors>({});
    const [saving, setSaving] = useState(false);
    const errors = fieldErrors(values, useCodeCheck(values.code, share.id), serverErrors);
    const valid = canSubmit(values, errors);

    const save = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!valid || saving) return;
        setSaving(true);
        try {
            await request(
                `/api/shares/${share.id}`,
                jsonBody("PATCH", {
                    title: values.title,
                    code: values.code,
                    allowDownload: values.allowDownload,
                    ...(values.choice !== "current" && { keep: keepOf(values) }),
                }),
            );
            toast.success("Saved");
            onSaved();
            onClose();
        } catch (error) {
            setSaving(false);
            if (isRevoked(error)) return onClose();
            const field = error instanceof ShareRequestError ? error.field : null;
            if (field === "title" || field === "code" || field === "keep") setServerErrors({ [field]: errorText(error) });
            else toast.error(errorText(error));
        }
    };

    return (
        <form className="contents" onSubmit={save}>
            <AlertDialogHeader>
                <AlertDialogTitle>Edit shared clip</AlertDialogTitle>
                <AlertDialogDescription>Changes apply at once. The file is not sent again.</AlertDialogDescription>
            </AlertDialogHeader>
            <ShareFields
                values={values}
                current={share.expiresAt}
                currentCode={share.code}
                errors={errors}
                onChange={(changes) => {
                    setServerErrors({});
                    setValues((current) => ({ ...current, ...changes }));
                }}
            />
            <AlertDialogFooter>
                <AlertDialogCancel type="button">Cancel</AlertDialogCancel>
                <Button type="submit" disabled={!valid || saving}>Save</Button>
            </AlertDialogFooter>
        </form>
    );
}
