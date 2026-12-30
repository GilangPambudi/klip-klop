"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Download } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DetailDialog } from "@/components/config/DetailDialog";
import { Pager } from "@/components/ui/pager";
import { formatDate, formatShortDate, send } from "@/components/config/send";
import { clipFormat, clipRange } from "@/lib/clip-text";
import { clipTitle } from "@/lib/filenames";
import type { AllClips, ClipRow } from "@/lib/links";

const isShared = (row: ClipRow) => row.share?.status === "ready" || row.share?.status === "missing";

function fileState(row: ClipRow) {
    if (isShared(row)) return { label: "Shared", variant: "default" as const };
    if (row.available) return { label: "Available", variant: "default" as const };
    return { label: "Expired", variant: "outline" as const };
}

function link(href: string, text: string) {
    return <a href={href} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">{text}</a>;
}

function detailGroups(row: ClipRow): [string, ReactNode][][] {
    const shared = isShared(row) ? row.share : null;
    const groups: [string, ReactNode][][] = [
        [
            ["Range", clipRange(row)],
            ["Format", clipFormat(row)],
            row.upload ? ["Source", "Uploaded file"] : [row.platform, link(row.sourceUrl, row.sourceUrl)],
        ],
        [
            ...(shared ? [] : [[row.available ? "Expires" : "Expired", formatDate(row.expiresAt)] as [string, ReactNode]]),
            ["Downloaded", `${row.fileDownloads}×`],
            ["User ID", row.userId],
        ],
    ];
    if (shared) {
        const url = new URL(shared.path, window.location.origin).href;
        groups.push([
            ["Link", link(url, url)],
            ["Views", shared.views],
            ["Expires", shared.expiresAt ? formatDate(shared.expiresAt) : "Never"],
            ["Stored on", "Phone"],
        ]);
    }
    return groups;
}

const SORTS = [
    { id: "newest", label: "Newest first" },
    { id: "oldest", label: "Oldest first" },
    { id: "user", label: "User A to Z" },
    { id: "downloads", label: "Most downloaded" },
];

export function ClipsTab() {
    const [view, setView] = useState({ query: "", sort: "newest", page: 0 });
    const [clips, setClips] = useState<AllClips | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [opened, setOpened] = useState<ClipRow | null>(null);
    const { query, sort, page } = view;

    useEffect(() => {
        let current = true;
        const timer = setTimeout(() => {
            send<AllClips>(`/api/admin/clips?${new URLSearchParams({ q: query, sort, page: String(page) })}`, "GET")
                .then((next) => {
                    if (!current) return;
                    setClips(next);
                    setError(null);
                })
                .catch((err) => current && setError(err instanceof Error ? err.message : String(err)));
        }, 250);
        return () => {
            current = false;
            clearTimeout(timer);
        };
    }, [query, sort, page]);

    return (
        <>
            <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                    className="sm:flex-1"
                    aria-label="Search clips"
                    placeholder="Search by user, video or link"
                    value={query}
                    onChange={(e) => setView({ ...view, query: e.target.value, page: 0 })}
                />
                <Select value={sort} onValueChange={(next) => setView({ ...view, sort: next, page: 0 })}>
                    <SelectTrigger className="sm:w-52" aria-label="Sort by"><SelectValue /></SelectTrigger>
                    <SelectContent>
                        {SORTS.map((s) => (
                            <SelectItem key={s.id} value={s.id}>{s.label}</SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </div>

            {error && <p className="text-sm text-destructive">Could not load the clips: {error}</p>}
            {!error && !clips && <p className="text-sm text-muted-foreground">Loading...</p>}
            {clips?.total === 0 && (
                <p className="rounded-base border-2 border-border bg-secondary-background p-6 text-center text-sm text-muted-foreground">No clips found.</p>
            )}

            {clips && clips.total > 0 && (
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Video</TableHead>
                            <TableHead>User</TableHead>
                            <TableHead>Made</TableHead>
                            <TableHead>Downloaded</TableHead>
                            <TableHead>File</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {clips.rows.map((row) => (
                            <TableRow key={row.token} onOpen={() => setOpened(row)}>
                                <TableCell>
                                    <span title={row.name} className="font-heading max-lg:break-all lg:block lg:max-w-56 lg:truncate xl:max-w-lg">{clipTitle(row.name)}</span>
                                </TableCell>
                                <TableCell label="User"><span className="wrap-anywhere lg:block lg:max-w-48 lg:truncate">{row.userName || "(no name)"}</span></TableCell>
                                <TableCell label="Made">{formatShortDate(row.createdAt)}</TableCell>
                                <TableCell label="Downloaded">{row.fileDownloads}×</TableCell>
                                <TableCell label="File">
                                    <Badge variant={fileState(row).variant} className="min-w-24">{fileState(row).label}</Badge>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            )}
            {clips && clips.pages > 1 && (
                <Pager page={clips.page} pages={clips.pages} total={clips.total} onPage={(next) => setView({ ...view, page: next })} />
            )}

            {opened && (
                <DetailDialog
                    title={clipTitle(opened.name)}
                    description={`Clipped by ${opened.userName || "(no name)"} on ${formatDate(opened.createdAt)}`}
                    onClose={() => setOpened(null)}
                    groups={detailGroups(opened)}
                >
                    {opened.available && !isShared(opened) && (
                        <a href={`/api/d/${opened.token}`} className={buttonVariants()}>
                            <Download /> Download
                        </a>
                    )}
                </DetailDialog>
            )}
        </>
    );
}
