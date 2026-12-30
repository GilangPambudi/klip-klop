"use client";

import { useState } from "react";
import { Copy, Download, History, MoreHorizontal, Pencil, Play, Scissors, Share2, Trash2 } from "lucide-react";
import type { ShareTarget } from "@/components/video-editor/share-client";
import type { SharingOptions } from "@/lib/share-types";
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
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Pager } from "@/components/ui/pager";
import { clipFormat, clipRange } from "@/lib/clip-text";
import { clipTitle } from "@/lib/filenames";
import { cleanTitle } from "@/lib/share-rules";
import type { DownloadHistory, HistoryRow } from "@/lib/links";

interface ClipHistoryProps {
    history: DownloadHistory;
    credits: number | null;
    blockedReason: string | null;
    isClipping: boolean;
    onPage: (page: number) => void;
    onCopy: (url: string) => void;
    onPreview: (file: string) => void;
    onDelete: (row: HistoryRow) => void;
    onClipAgain: (row: HistoryRow) => void;
    onOpenInEditor: (row: HistoryRow) => void;
    sharing: SharingOptions | null;
    onShare: (target: ShareTarget) => void;
}

function formatSize(bytes: number) {
    const mb = bytes / (1024 * 1024);
    return mb >= 1024 ? `${(mb / 1024).toFixed(1)} GB` : `${mb.toFixed(1)} MB`;
}

function formatRemaining(expiresAt: string) {
    const ms = new Date(expiresAt).getTime() - Date.now();
    const hours = Math.floor(ms / 3_600_000);
    return hours >= 1 ? `${hours}h` : `${Math.max(1, Math.floor(ms / 60_000))}m`;
}

function clipDetails(row: HistoryRow) {
    return `${clipTitle(row.name)}, ${clipRange(row).toLowerCase()}, ${clipFormat(row)}`;
}

export function ClipHistory({
    history,
    credits,
    blockedReason,
    isClipping,
    onPage,
    onCopy,
    onPreview,
    onDelete,
    onClipAgain,
    onOpenInEditor,
    sharing,
    onShare,
}: ClipHistoryProps) {
    const [again, setAgain] = useState<HistoryRow | null>(null);
    const [deleting, setDeleting] = useState<HistoryRow | null>(null);

    if (history.total === 0) {
        return (
            <div data-tab-content className="text-muted-foreground flex flex-col items-center justify-center py-16 text-center">
                <History className="mb-3 h-10 w-10 opacity-40" />
                <p className="text-sm">No clips yet</p>
                <p className="text-sm">Every clip you make is listed here.</p>
            </div>
        );
    }

    return (
        <>
            <div data-tab-content key={history.page} className="divide-y-2 divide-border">
                {history.rows.map((row) => {
                    const moved = sharing && !row.available ? row.share : null;
                    return (
                    <div key={row.token} className="py-4 text-sm first:pt-0">
                        <p title={row.name} className="line-clamp-2 font-heading wrap-anywhere">{clipTitle(row.name)}</p>
                        <div className="mt-1 flex flex-wrap gap-x-5 text-muted-foreground">
                            <span>{clipRange(row)}</span>
                            <span>{clipFormat(row)}</span>
                            {row.available && <span>{formatSize(row.size ?? 0)}</span>}
                        </div>
                        <div className="mt-2 flex items-center gap-2">
                            <span className="min-w-0 flex-1 text-muted-foreground">
                                {row.available
                                    ? `${formatRemaining(row.expiresAt)} left`
                                    : moved
                                      ? "Shared"
                                      : new Date(row.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                            </span>
                            {row.available ? (
                                <>
                                    <a href={`/api/d/${row.token}`} download className={buttonVariants({ variant: "outline", size: "sm" })}>
                                        <Download /> Download
                                    </a>
                                    <DropdownMenu modal={false}>
                                        <DropdownMenuTrigger asChild>
                                            <Button variant="outline" size="icon" className="size-9 flex-none" aria-label={`More actions for ${row.name}`}>
                                                <MoreHorizontal />
                                            </Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent align="end">
                                            <DropdownMenuItem onSelect={() => onPreview(row.file)}><Play /> Preview</DropdownMenuItem>
                                            <DropdownMenuItem onSelect={() => onCopy(`/api/d/${row.token}`)}><Copy /> Copy link</DropdownMenuItem>
                                            {sharing && row.format === "mp4" && !row.share && (
                                                <DropdownMenuItem
                                                    disabled={!sharing.configured}
                                                    onSelect={() => onShare({
                                                        token: row.token,
                                                        file: row.file,
                                                        title: cleanTitle(clipTitle(row.name)),
                                                        start: row.start,
                                                        end: row.end,
                                                        height: row.height,
                                                    })}
                                                >
                                                    <Share2 /> Share
                                                </DropdownMenuItem>
                                            )}
                                            {!row.upload && <DropdownMenuItem onSelect={() => setAgain(row)}><Scissors /> Clip again</DropdownMenuItem>}
                                            <DropdownMenuSeparator />
                                            <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(row)}><Trash2 /> Delete</DropdownMenuItem>
                                        </DropdownMenuContent>
                                    </DropdownMenu>
                                </>
                            ) : moved?.status === "ready" ? (
                                <>
                                    <Button variant="outline" size="sm" onClick={() => onCopy(moved.path)}>
                                        <Copy /> Copy link
                                    </Button>
                                    {!row.upload && (
                                        <DropdownMenu modal={false}>
                                            <DropdownMenuTrigger asChild>
                                                <Button variant="outline" size="icon" className="size-9 flex-none" aria-label={`More actions for ${row.name}`}>
                                                    <MoreHorizontal />
                                                </Button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent align="end">
                                                <DropdownMenuItem onSelect={() => setAgain(row)}><Scissors /> Clip again</DropdownMenuItem>
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                    )}
                                </>
                            ) : !row.upload && (
                                <Button variant="outline" size="sm" onClick={() => setAgain(row)}>
                                    <Scissors /> Clip again
                                </Button>
                            )}
                        </div>
                    </div>
                    );
                })}
                {history.pages > 1 && (
                    <div className="pt-4">
                        <Pager page={history.page} pages={history.pages} total={history.total} onPage={onPage} />
                    </div>
                )}
            </div>

            <AlertDialog open={!!again} onOpenChange={(open) => !open && setAgain(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Clip this again?</AlertDialogTitle>
                        <AlertDialogDescription className="wrap-anywhere">
                            {again && `${clipDetails(again)}. `}
                            Clip now makes exactly the same clip
                            {credits !== null && ` for 1 credit (you have ${credits})`}. Open in editor loads the same settings and plays them first
                            {credits !== null && ", without using a credit"}.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <Button
                            variant="secondary"
                            onClick={() => {
                                if (again) onOpenInEditor(again);
                                setAgain(null);
                            }}
                        >
                            <Pencil /> Open in editor
                        </Button>
                        <Button
                            disabled={isClipping || !!blockedReason}
                            onClick={() => {
                                if (again) onClipAgain(again);
                                setAgain(null);
                            }}
                        >
                            <Scissors /> {blockedReason ?? (isClipping ? "Clipping..." : "Clip now")}
                        </Button>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            <AlertDialog open={!!deleting} onOpenChange={(open) => !open && setDeleting(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Delete this file?</AlertDialogTitle>
                        <AlertDialogDescription className="wrap-anywhere">
                            {deleting?.name} will be removed from the server and its download link will stop working. It stays in your history as expired.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction className={buttonVariants({ variant: "destructive" })} onClick={() => deleting && onDelete(deleting)}>
                            <Trash2 /> Delete
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}
