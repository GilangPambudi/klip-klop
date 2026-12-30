"use client";

import { useState } from "react";
import {
    closestCenter,
    DndContext,
    KeyboardSensor,
    PointerSensor,
    useSensor,
    useSensors,
    type DragEndEvent,
    type Modifier,
} from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, MoreHorizontal, Pencil, Plus, Trash2, Zap } from "lucide-react";
import { toast } from "sonner";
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
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { CloseFirstButton, CloseFirstItem, DetailDialog } from "@/components/config/DetailDialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { fieldLabel } from "@/components/config/Section";
import { send } from "@/components/config/send";
import { PLATFORMS, platformLabel, type PlatformId } from "@/lib/platforms";
import { cn } from "@/lib/utils";

export interface ProxyRow {
    id: number;
    name: string;
    url: string;
    position: number;
    enabled: boolean;
    platforms: string;
}

interface TestResult {
    ok: boolean;
    ip: string | null;
    ms: number;
    error: string | null;
}

interface ProxyDraft {
    id: number | null;
    name: string;
    url: string;
    platforms: PlatformId[];
}

interface ProxiesTabProps {
    proxies: ProxyRow[];
    onChange: (proxies: ProxyRow[]) => void;
    onFail: (title: string, err: unknown) => void;
}

const platformList = (value: string) =>
    value.split(",").filter((p): p is PlatformId => PLATFORMS.some((x) => x.id === p));

const verticalOnly: Modifier = ({ transform }) => ({ ...transform, x: 0 });

export function ProxiesTab({ proxies, onChange, onFail }: ProxiesTabProps) {
    const [tests, setTests] = useState<Record<number, TestResult | "running">>({});
    const [busy, setBusy] = useState(false);
    const [draft, setDraft] = useState<ProxyDraft | null>(null);
    const [deleting, setDeleting] = useState<ProxyRow | null>(null);
    const [openedId, setOpenedId] = useState<number | null>(null);
    const opened = proxies.find((p) => p.id === openedId);
    const openedTest = opened && tests[opened.id];
    const openedResult = openedTest === "running" ? undefined : openedTest;
    const sensors = useSensors(
        useSensor(PointerSensor),
        useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
    );

    const change = async (failTitle: string, work: () => Promise<ProxyRow[]>) => {
        setBusy(true);
        try {
            onChange(await work());
            return true;
        } catch (err) {
            onFail(failTitle, err);
            return false;
        } finally {
            setBusy(false);
        }
    };

    const saveDraft = async () => {
        if (!draft) return;
        const body = { name: draft.name, url: draft.url, platforms: draft.platforms };
        const saved = await change("Could not save proxy", () =>
            draft.id === null
                ? send("/api/admin/proxies", "POST", body)
                : send(`/api/admin/proxies/${draft.id}`, "PATCH", body),
        );
        if (saved) setDraft(null);
    };

    const edit = (proxy: ProxyRow) =>
        setDraft({ id: proxy.id, name: proxy.name, url: proxy.url, platforms: platformList(proxy.platforms) });

    const toggle = (proxy: ProxyRow) =>
        change("Could not update proxy", () => send(`/api/admin/proxies/${proxy.id}`, "PATCH", { enabled: !proxy.enabled }));

    const remove = (proxy: ProxyRow) =>
        change("Could not delete proxy", () => send(`/api/admin/proxies/${proxy.id}`, "DELETE"));

    const reorder = async ({ active, over }: DragEndEvent) => {
        if (!over || active.id === over.id) return;
        const before = proxies;
        const next = arrayMove(
            before,
            before.findIndex((p) => p.id === active.id),
            before.findIndex((p) => p.id === over.id),
        );
        onChange(next);
        const saved = await change("Could not reorder proxies", () =>
            send("/api/admin/proxies", "PUT", { order: next.map((p) => p.id) }),
        );
        if (saved) toast.success("Proxy order saved");
        else onChange(before);
    };

    const test = async (proxy: ProxyRow) => {
        setTests((t) => ({ ...t, [proxy.id]: "running" }));
        try {
            const result = await send<TestResult>("/api/admin/proxies/test", "POST", { url: proxy.url });
            setTests((t) => ({ ...t, [proxy.id]: result }));
        } catch (err) {
            setTests((t) => {
                const next = { ...t };
                delete next[proxy.id];
                return next;
            });
            onFail("Could not test proxy", err);
        }
    };

    return (
        <>
            <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="flex-1 text-sm text-muted-foreground">
                    {proxies.some((p) => p.enabled)
                        ? "Tried top to bottom. When one fails, the next one takes over. Drag to change the order."
                        : "No proxy is on, so every platform goes direct from this server."}
                </p>
                <Button onClick={() => setDraft({ id: null, name: "", url: "http://", platforms: ["youtube"] })}>
                    <Plus /> Add proxy
                </Button>
            </div>

            {proxies.length === 0 ? (
                <p className="rounded-base border-2 border-border bg-secondary-background p-6 text-center text-sm text-muted-foreground">No proxies yet.</p>
            ) : (
                <DndContext id="proxies" sensors={sensors} collisionDetection={closestCenter} modifiers={[verticalOnly]} onDragEnd={(e) => void reorder(e)}>
                    <SortableContext items={proxies.map((p) => p.id)} strategy={verticalListSortingStrategy}>
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead className="w-px">Order</TableHead>
                                    <TableHead>Proxy</TableHead>
                                    <TableHead>Used for</TableHead>
                                    <TableHead>Status</TableHead>
                                    <TableHead>Last test</TableHead>
                                    <TableHead><span className="sr-only">Actions</span></TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {proxies.map((proxy, index) => (
                                    <SortableProxy
                                        key={proxy.id}
                                        proxy={proxy}
                                        number={index + 1}
                                        result={tests[proxy.id]}
                                        busy={busy}
                                        onOpen={() => setOpenedId(proxy.id)}
                                        onTest={() => void test(proxy)}
                                        onToggle={() => void toggle(proxy)}
                                        onEdit={() => edit(proxy)}
                                        onDelete={() => setDeleting(proxy)}
                                    />
                                ))}
                            </TableBody>
                        </Table>
                    </SortableContext>
                </DndContext>
            )}

            {opened && (
                <DetailDialog
                    title={opened.name}
                    description={opened.enabled ? `On, number ${proxies.indexOf(opened) + 1} in line` : "Off, skipped until you turn it on"}
                    onClose={() => setOpenedId(null)}
                    groups={[
                        [
                            ["On", <Switch key="on" checked={opened.enabled} disabled={busy} onCheckedChange={() => void toggle(opened)} aria-label={`${opened.name} on`} />],
                            ["Address", opened.url],
                            ["Used for", platformList(opened.platforms).map(platformLabel).join(", ")],
                        ],
                        [
                            ["Last test", openedTest === undefined ? "Not tested" : openedTest === "running" ? "Testing..." : openedTest.ok ? "Passed" : "Failed"],
                            ...(openedResult?.ip ? [["Exit IP", openedResult.ip] as [string, string]] : []),
                            ...(openedResult ? [["Time", `${(openedResult.ms / 1000).toFixed(1)}s`] as [string, string]] : []),
                            ...(openedResult?.error ? [["Error", openedResult.error] as [string, string]] : []),
                        ],
                    ]}
                    menu={
                        <CloseFirstItem variant="destructive" then={() => setDeleting(opened)}>
                            <Trash2 /> Delete
                        </CloseFirstItem>
                    }
                >
                    <CloseFirstButton variant="outline" then={() => edit(opened)}>
                        <Pencil /> Edit
                    </CloseFirstButton>
                    <Button disabled={openedTest === "running"} onClick={() => void test(opened)}>
                        <Zap /> {openedTest === "running" ? "Testing..." : "Test"}
                    </Button>
                </DetailDialog>
            )}

            <AlertDialog open={!!draft} onOpenChange={(open) => !open && setDraft(null)}>
                <AlertDialogContent size="md">
                    <AlertDialogHeader>
                        <AlertDialogTitle>{draft?.id === null ? "Add proxy" : "Edit proxy"}</AlertDialogTitle>
                        <AlertDialogDescription>
                            An HTTP proxy this server can reach, like http://127.0.0.1:18888. Cutting a clip needs HTTP; SOCKS only works for full downloads.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    {draft && (
                        <div className="flex flex-col gap-3">
                            <div className="flex flex-col gap-1.5">
                                <Label htmlFor="proxy-name" className={fieldLabel}>Name</Label>
                                <Input id="proxy-name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
                            </div>
                            <div className="flex flex-col gap-1.5">
                                <Label htmlFor="proxy-url" className={fieldLabel}>Address</Label>
                                <Input id="proxy-url" autoComplete="off" value={draft.url} onChange={(e) => setDraft({ ...draft, url: e.target.value })} />
                            </div>
                            <div className="flex flex-col gap-1.5">
                                <span className={fieldLabel}>Use for</span>
                                <div className="flex flex-wrap gap-2">
                                    {PLATFORMS.map((p) => {
                                        const on = draft.platforms.includes(p.id);
                                        return (
                                            <Button
                                                key={p.id}
                                                size="sm"
                                                variant={on ? "default" : "outline"}
                                                aria-pressed={on}
                                                onClick={() =>
                                                    setDraft({
                                                        ...draft,
                                                        platforms: on ? draft.platforms.filter((x) => x !== p.id) : [...draft.platforms, p.id],
                                                    })
                                                }
                                            >
                                                {p.label}
                                            </Button>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                    )}
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <Button disabled={busy} onClick={() => void saveDraft()}>Save</Button>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            <AlertDialog open={!!deleting} onOpenChange={(open) => !open && setDeleting(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Delete this proxy?</AlertDialogTitle>
                        <AlertDialogDescription className="wrap-anywhere">
                            {deleting?.name} ({deleting?.url})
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

interface SortableProxyProps {
    proxy: ProxyRow;
    number: number;
    result: TestResult | "running" | undefined;
    busy: boolean;
    onOpen: () => void;
    onTest: () => void;
    onToggle: () => void;
    onEdit: () => void;
    onDelete: () => void;
}

function SortableProxy({ proxy, number, result, busy, onOpen, onTest, onToggle, onEdit, onDelete }: SortableProxyProps) {
    const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
        id: proxy.id,
        disabled: busy,
    });
    const tested = result === "running" ? undefined : result;

    return (
        <TableRow
            ref={setNodeRef}
            onOpen={onOpen}
            style={{ transform: CSS.Translate.toString(transform), transition }}
            className={cn(isDragging && "relative z-10 bg-background max-lg:border-foreground max-lg:bg-background")}
        >
            <TableCell>
                <div className="flex items-center gap-3">
                    <button
                        ref={setActivatorNodeRef}
                        type="button"
                        className="flex size-9 flex-none cursor-grab touch-none items-center justify-center rounded-base text-muted-foreground ring-offset-background hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 active:cursor-grabbing [&_svg]:size-5"
                        {...attributes}
                        {...listeners}
                        aria-label={`Reorder ${proxy.name}`}
                    >
                        <GripVertical />
                    </button>
                    <span className="flex size-7 flex-none items-center justify-center rounded-full border-2 border-border text-sm font-heading">{number}</span>
                </div>
            </TableCell>
            <TableCell>
                <span className={cn("font-heading wrap-anywhere lg:block lg:max-w-56 lg:truncate", !proxy.enabled && "text-muted-foreground")}>{proxy.name}</span>
            </TableCell>
            <TableCell label="Used for">
                <span className="lg:block lg:max-w-36 lg:truncate xl:max-w-xs">{platformList(proxy.platforms).map(platformLabel).join(", ")}</span>
            </TableCell>
            <TableCell label="Status">
                <Switch className="align-middle" checked={proxy.enabled} disabled={busy} onCheckedChange={onToggle} aria-label={`${proxy.name} on`} />
            </TableCell>
            <TableCell label="Last test">
                {tested ? (
                    <Badge variant={tested.ok ? "default" : "destructive"}>{tested.ok ? "Passed" : "Failed"}</Badge>
                ) : (
                    <span className="text-muted-foreground">{result === "running" ? "Testing..." : "Not tested"}</span>
                )}
            </TableCell>
            <TableCell>
                <div className="flex justify-end gap-2">
                    <Button variant="outline" size="sm" disabled={result === "running"} onClick={onTest}>
                        <Zap /> Test
                    </Button>
                    <DropdownMenu modal={false}>
                        <DropdownMenuTrigger asChild>
                            <Button variant="outline" size="icon" className="size-9" aria-label={`More actions for ${proxy.name}`}>
                                <MoreHorizontal />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuItem onSelect={onEdit}><Pencil /> Edit</DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem variant="destructive" onSelect={onDelete}><Trash2 /> Delete</DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            </TableCell>
        </TableRow>
    );
}
