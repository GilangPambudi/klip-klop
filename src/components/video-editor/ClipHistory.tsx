"use client";

import { useState } from "react";
import { Copy, Download, History, Pencil, Play, Scissors, Share2, Trash2 } from "lucide-react";
import { CloseFirstButton, CloseFirstItem, DetailDialog } from "@/components/config/DetailDialog";
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { timeLeft, type ShareTarget } from "@/components/video-editor/share-client";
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

const ROW_BUTTON = "w-full gap-1.5 px-1";
function shortDay(value: string) {
    return new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function dateTime(value: string) {
    return new Date(value).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
}

function movedShare(row: HistoryRow, sharing: SharingOptions | null) {
    return sharing && !row.available ? row.share : null;
}

function canShareRow(row: HistoryRow, sharing: SharingOptions | null) {
    return !!sharing && row.available && row.format === "mp4" && !row.share;
}

function shareTarget(row: HistoryRow): ShareTarget {
    return {
        token: row.token,
        file: row.file,
        title: cleanTitle(clipTitle(row.name)),
        start: row.start,
        end: row.end,
        height: row.height,
    };
}

function clipDescription(row: HistoryRow) {
    return row.upload ? `Uploaded on ${shortDay(row.createdAt)}` : `Clipped from ${row.platform} on ${shortDay(row.createdAt)}`;
}

function clipGroups(row: HistoryRow, moved: HistoryRow["share"]) {
    const file: [string, string][] = [
        ["Range", clipRange(row)],
        ["Format", clipFormat(row)],
    ];
    if (row.available) file.push(["Size", formatSize(row.size ?? 0)]);
    const state: [string, string][] = row.available
        ? [["Expires", `${dateTime(row.expiresAt)} (${formatRemaining(row.expiresAt)} left)`]]
        : moved?.status === "ready"
          ? [
                ["Shared", moved.path],
                ["Expires", moved.expiresAt ? `${dateTime(moved.expiresAt)} (${timeLeft(moved.expiresAt)})` : "Never"],
            ]
          : [["File", moved ? "Shared" : "Expired"]];
    if (moved && moved.views > 0) state.push(["Views", String(moved.views)]);
    if (row.fileDownloads > 0) state.push(["Downloads", String(row.fileDownloads)]);
    return [file, state];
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
    const [detail, setDetail] = useState<HistoryRow | null>(null);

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
                    const moved = movedShare(row, sharing);
                    const link = moved?.status === "ready" ? moved.path : null;
                    const shareable = canShareRow(row, sharing);
                    const clipAgain = (column: string) => (
                        <Button variant="outline" size="sm" className={`${ROW_BUTTON} ${column}`} onClick={() => setAgain(row)}>
                            <Scissors /> Clip again
                        </Button>
                    );
                    const download = (variant: "default" | "outline", column: string) => (
                        <a href={`/api/d/${row.token}`} download className={buttonVariants({ variant, size: "sm", className: `${ROW_BUTTON} ${column}` })}>
                            <Download /> Download
                        </a>
                    );
                    return (
                        <div
                            key={row.token}
                            className="-mx-1.5 cursor-pointer px-1.5 py-4 text-sm transition-colors first:-mt-2 first:pt-2 hover:bg-secondary-background"
                            onClick={(event) => !(event.target as Element).closest("a, button") && setDetail(row)}
                        >
                            <p title={row.name}>
                                <button
                                    type="button"
                                    className="rounded-base text-left font-heading hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                                    onClick={() => setDetail(row)}
                                >
                                    <span className="line-clamp-2 wrap-anywhere">{clipTitle(row.name)}</span>
                                </button>
                            </p>
                            <div className="mt-1 flex flex-wrap gap-x-5 text-muted-foreground">
                                <span>{clipRange(row)}</span>
                                <span>{clipFormat(row)}</span>
                                {row.available && <span>{formatSize(row.size ?? 0)}</span>}
                                <span>
                                    {row.available ? `${formatRemaining(row.expiresAt)} left` : moved ? "Shared" : shortDay(row.createdAt)}
                                </span>
                            </div>
                            {(row.available || link || !row.upload) && (
                                <div className="mt-2 grid grid-cols-2 gap-2">
                                    {shareable ? (
                                        <>
                                            {download("outline", "")}
                                            <Button size="sm" className={ROW_BUTTON} disabled={!sharing?.configured} onClick={() => onShare(shareTarget(row))}>
                                                <Share2 /> Share
                                            </Button>
                                        </>
                                    ) : row.available ? (
                                        <>
                                            {!row.upload && clipAgain("")}
                                            {download("default", "col-start-2")}
                                        </>
                                    ) : link ? (
                                        <>
                                            {!row.upload && clipAgain("")}
                                            <Button size="sm" className={`${ROW_BUTTON} col-start-2`} onClick={() => onCopy(link)}>
                                                <Copy /> Copy link
                                            </Button>
                                        </>
                                    ) : (
                                        clipAgain("col-start-2")
                                    )}
                                </div>
                            )}
                        </div>
                    );
                })}
                {history.pages > 1 && (
                    <div className="pt-4">
                        <Pager page={history.page} pages={history.pages} total={history.total} onPage={onPage} />
                    </div>
                )}
            </div>

            {detail && (
                <ClipDetail
                    key={detail.token}
                    row={detail}
                    sharing={sharing}
                    onClose={() => setDetail(null)}
                    onCopy={onCopy}
                    onPreview={() => onPreview(detail.file)}
                    onDelete={() => setDeleting(detail)}
                    onClipAgain={() => setAgain(detail)}
                    onShare={() => onShare(shareTarget(detail))}
                />
            )}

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

interface ClipDetailProps {
    row: HistoryRow;
    sharing: SharingOptions | null;
    onClose: () => void;
    onCopy: (url: string) => void;
    onPreview: () => void;
    onDelete: () => void;
    onClipAgain: () => void;
    onShare: () => void;
}

function ClipDetail({ row, sharing, onClose, onCopy, onPreview, onDelete, onClipAgain, onShare }: ClipDetailProps) {
    const moved = movedShare(row, sharing);
    const link = moved?.status === "ready" ? moved.path : null;
    const shareable = canShareRow(row, sharing);
    const clipAgainIsPrimary = !row.available && !link;
    const download = (variant: "default" | "outline") => (
        <a href={`/api/d/${row.token}`} download className={buttonVariants({ variant })}>
            <Download /> Download
        </a>
    );

    return (
        <DetailDialog
            title={clipTitle(row.name)}
            description={clipDescription(row)}
            groups={clipGroups(row, moved)}
            onClose={onClose}
            menu={row.available && (
                <>
                    <CloseFirstItem then={onPreview}><Play /> Preview</CloseFirstItem>
                    <DropdownMenuItem onSelect={() => onCopy(`/api/d/${row.token}`)}><Copy /> Copy link</DropdownMenuItem>
                    {shareable && !row.upload && <CloseFirstItem then={onClipAgain}><Scissors /> Clip again</CloseFirstItem>}
                    <DropdownMenuSeparator />
                    <CloseFirstItem variant="destructive" then={onDelete}><Trash2 /> Delete</CloseFirstItem>
                </>
            )}
        >
            {!row.upload && !clipAgainIsPrimary && !shareable && (
                <CloseFirstButton variant="outline" then={onClipAgain}>
                    <Scissors /> Clip again
                </CloseFirstButton>
            )}
            {shareable ? (
                <>
                    {download("outline")}
                    <CloseFirstButton disabled={!sharing?.configured} then={onShare}>
                        <Share2 /> Share
                    </CloseFirstButton>
                </>
            ) : row.available ? (
                download("default")
            ) : link ? (
                <Button onClick={() => onCopy(link)}>
                    <Copy /> Copy link
                </Button>
            ) : (
                !row.upload && (
                    <CloseFirstButton then={onClipAgain}>
                        <Scissors /> Clip again
                    </CloseFirstButton>
                )
            )}
        </DetailDialog>
    );
}
