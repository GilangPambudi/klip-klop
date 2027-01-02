"use client";

import { useState, type ReactNode } from "react";
import { Ban, Coins, History, Infinity as InfinityIcon, MoreHorizontal, Share2, ShieldCheck, ShieldOff } from "lucide-react";
import { toast } from "sonner";
import { AvatarImage } from "@/components/AvatarImage";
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { DataTable, type DataColumn } from "@/components/config/DataTable";
import { CloseFirstButton, DetailDialog } from "@/components/config/DetailDialog";
import { HistoryPanel } from "@/components/config/HistoryPanel";
import { fieldLabel } from "@/components/config/Section";
import { formatDate, formatDay, formatShortDate, send } from "@/components/config/send";
import { cn } from "@/lib/utils";

export interface UserRow {
    id: string;
    provider: string;
    name: string;
    image: string | null;
    credits: number;
    unlimited: boolean;
    banned: boolean;
    admin: boolean;
    canShare: boolean;
    held: boolean;
    downloads: number;
    /** First login to Klip-Klop. */
    createdAt: string;
    /** Read from the account ID; null for other providers. */
    discordCreatedAt: string | null;
    lastLoginAt: string;
    lastIp: string | null;
}

type Flag = "unlimited" | "banned" | "admin" | "canShare";

const FILTERS: { id: string; label: string; match: (user: UserRow) => boolean }[] = [
    { id: "all", label: "All users", match: () => true },
    { id: "unlimited", label: "Unlimited", match: (u) => u.unlimited },
    { id: "empty", label: "Out of credits", match: (u) => !u.unlimited && u.credits === 0 },
    { id: "banned", label: "Banned", match: (u) => u.banned },
    { id: "admin", label: "Admins", match: (u) => u.admin },
];

const CONFIRM: Record<Flag, Record<"on" | "off", { title: string; text: string; action: string }>> = {
    banned: {
        on: { title: "Ban this user?", text: "They can no longer make clips. Their credits stay as they are.", action: "Ban" },
        off: { title: "Unban this user?", text: "They can make clips again.", action: "Unban" },
    },
    admin: {
        on: { title: "Make this user an admin?", text: "They can open /config, change proxies and settings, and edit every account, yours included.", action: "Make admin" },
        off: { title: "Remove admin?", text: "They lose access to /config.", action: "Remove admin" },
    },
    unlimited: {
        on: { title: "Give unlimited clips?", text: "Clips stop using credits, and the limits on length, size and time no longer apply.", action: "Make unlimited" },
        off: { title: "Remove unlimited?", text: "Clips use credits again, starting from the balance the account already has.", action: "Remove unlimited" },
    },
    canShare: {
        on: { title: "Let {name} share clips?", text: "Shared clips are stored on your phone and get a public link.", action: "Turn on sharing" },
        off: { title: "Stop {name} from sharing?", text: "Clips they already shared keep working until they expire.", action: "Turn off sharing" },
    },
};

const QUICK_ADD = [5, 10, 50];

interface UsersTabProps {
    users: UserRow[];
    selfId: string;
    onChange: (users: UserRow[]) => void;
    onFail: (title: string, err: unknown) => void;
}

export function UsersTab({ users, selfId, onChange, onFail }: UsersTabProps) {
    const [query, setQuery] = useState("");
    const [filter, setFilter] = useState("all");
    const [busy, setBusy] = useState(false);
    const [crediting, setCrediting] = useState<{ user: UserRow; total: string } | null>(null);
    const [confirming, setConfirming] = useState<{ user: UserRow; flag: Flag } | null>(null);
    const [openedId, setOpenedId] = useState<string | null>(null);
    const [historyOpen, setHistoryOpen] = useState(false);
    const opened = users.find((u) => u.id === openedId);

    function openDetails(user: UserRow, withHistory: boolean) {
        setHistoryOpen(withHistory);
        setOpenedId(user.id);
    }

    const flagSwitch = (user: UserRow, flag: Flag, label: string) => (
        <Switch
            className="align-middle"
            checked={user[flag]}
            disabled={flag === "admin" && user.id === selfId}
            onCheckedChange={() => setConfirming({ user, flag })}
            aria-label={`${user.name || user.id} ${label}`}
        />
    );

    const patch = async (user: UserRow, changes: Partial<Pick<UserRow, "credits" | Flag>>) => {
        setBusy(true);
        try {
            onChange(await send<UserRow[]>(`/api/admin/users/${encodeURIComponent(user.id)}`, "PATCH", changes));
            toast.success(`${user.name || "User"} updated`);
            return true;
        } catch (err) {
            onFail("Could not update user", err);
            return false;
        } finally {
            setBusy(false);
        }
    };

    const openCredits = async (user: UserRow) => {
        setBusy(true);
        try {
            const next = await send<UserRow[]>("/api/admin/users", "GET");
            onChange(next);
            const latest = next.find((u) => u.id === user.id);
            if (latest) setCrediting({ user: latest, total: String(latest.credits) });
        } catch (err) {
            onFail("Could not read the balance", err);
        } finally {
            setBusy(false);
        }
    };

    const total = Number(crediting?.total);
    const validTotal = !!crediting?.total.trim() && Number.isInteger(total) && total >= 0;

    const saveCredits = async () => {
        if (!crediting || !validTotal) return;
        if (await patch(crediting.user, { credits: total })) setCrediting(null);
    };

    const needle = query.trim().toLowerCase();
    const matches = FILTERS.find((f) => f.id === filter)!.match;
    const shown = users.filter(
        (u) =>
            matches(u) &&
            (u.name.toLowerCase().includes(needle) || u.id.toLowerCase().includes(needle) || (u.lastIp ?? "").includes(needle)),
    );

    const columns: DataColumn<UserRow>[] = [
        {
            id: "name",
            header: "User",
            accessorFn: (u) => u.name.toLowerCase(),
            sortFn: "text",
            enableHiding: false,
            cell: ({ row: { original: user } }) => (
                <div className="flex items-center gap-3">
                    <div className="flex size-9 flex-none items-center justify-center overflow-hidden rounded-full border-2 border-border bg-background">
                        <AvatarImage src={user.image} />
                    </div>
                    <span className={cn("min-w-0 font-heading wrap-anywhere lg:max-w-48 lg:truncate", user.banned && "text-muted-foreground line-through")}>
                        {user.name || "(no name)"}
                        {user.id === selfId && <span className="font-base text-muted-foreground"> (you)</span>}
                    </span>
                </div>
            ),
        },
        {
            id: "id",
            header: "User ID",
            accessorFn: (u) => u.id,
            sortFn: "text",
            cell: ({ row: { original: user } }) => <span className="max-lg:break-all">{user.id}</span>,
        },
        {
            id: "credits",
            header: "Credits",
            accessorFn: (u) => (u.unlimited ? Number.MAX_SAFE_INTEGER : u.credits),
            sortFn: "basic",
            cell: ({ row: { original: user } }) => (user.unlimited ? "Unlimited" : user.credits),
        },
        {
            id: "status",
            header: "Status",
            enableSorting: false,
            cell: ({ row: { original: user } }) => (
                <div className="flex gap-1.5 max-lg:flex-wrap max-lg:justify-end">
                    {user.banned && <Badge variant="destructive" className="min-w-18">Banned</Badge>}
                    {user.admin && <Badge className="min-w-18">Admin</Badge>}
                    {user.held && <Badge variant="outline">Credits held</Badge>}
                    {!user.banned && !user.admin && !user.held && <span className="text-muted-foreground">Regular</span>}
                </div>
            ),
        },
        {
            id: "share",
            header: "Share",
            accessorFn: (u) => (u.canShare ? 1 : 0),
            sortFn: "basic",
            sortDescFirst: true,
            cell: ({ row: { original: user } }) => flagSwitch(user, "canShare", "sharing"),
        },
        { id: "downloads", header: "Clips", accessorFn: (u) => u.downloads, sortFn: "basic", sortDescFirst: true },
        {
            id: "lastLoginAt",
            header: "Last login",
            accessorFn: (u) => u.lastLoginAt,
            sortFn: "basic",
            sortDescFirst: true,
            cell: ({ row: { original: user } }) => formatShortDate(user.lastLoginAt),
        },
        {
            id: "createdAt",
            header: "Account created",
            accessorFn: (u) => u.createdAt,
            sortFn: "basic",
            sortDescFirst: true,
            cell: ({ row: { original: user } }) => formatDay(user.createdAt),
        },
        {
            id: "discordCreatedAt",
            header: "Discord created",
            accessorFn: (u) => u.discordCreatedAt ?? "",
            sortFn: "basic",
            sortDescFirst: true,
            cell: ({ row: { original: user } }) => user.discordCreatedAt ? formatDay(user.discordCreatedAt) : "Unknown",
        },
        {
            id: "lastIp",
            header: "Last IP",
            accessorFn: (u) => u.lastIp ?? "",
            sortFn: "text",
            cell: ({ row: { original: user } }) => <span className="max-lg:break-all">{user.lastIp ?? "Unknown"}</span>,
        },
        {
            id: "actions",
            header: "",
            enableSorting: false,
            enableHiding: false,
            cell: ({ row: { original: user } }) => {
                const self = user.id === selfId;
                const ask = (flag: Flag) => () => setConfirming({ user, flag });
                return (
                    <div className="flex justify-end gap-2">
                        {!user.unlimited && (
                            <Button variant="outline" size="sm" disabled={busy} onClick={() => void openCredits(user)}>
                                <Coins /> Credits
                            </Button>
                        )}
                        <DropdownMenu modal={false}>
                            <DropdownMenuTrigger asChild>
                                <Button variant="outline" size="icon" className="size-9" disabled={busy} aria-label={`More actions for ${user.name}`}>
                                    <MoreHorizontal />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                                <DropdownMenuItem onSelect={() => openDetails(user, true)}><History /> Clip history</DropdownMenuItem>
                                <DropdownMenuItem onSelect={ask("unlimited")}>
                                    <InfinityIcon /> {user.unlimited ? "Remove unlimited" : "Make unlimited"}
                                </DropdownMenuItem>
                                <DropdownMenuItem onSelect={ask("canShare")}>
                                    <Share2 /> {user.canShare ? "Turn off sharing" : "Turn on sharing"}
                                </DropdownMenuItem>
                                <DropdownMenuItem disabled={self} onSelect={ask("admin")}>
                                    {user.admin ? <ShieldOff /> : <ShieldCheck />} {user.admin ? "Remove admin" : "Make admin"}
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem disabled={self} variant={user.banned ? "default" : "destructive"} onSelect={ask("banned")}>
                                    <Ban /> {user.banned ? "Unban" : "Ban"}
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>
                );
            },
        },
    ];

    const turningOn = confirming ? !confirming.user[confirming.flag] : false;
    const question = confirming && CONFIRM[confirming.flag][turningOn ? "on" : "off"];
    const dangerous = confirming?.flag === "banned" && turningOn;

    return (
        <>
            <DataTable
                columns={columns}
                data={shown}
                rowId={(u) => u.id}
                initialSort={[{ id: "lastLoginAt", desc: true }]}
                filterKey={`${filter}:${needle}`}
                empty="No users found."
                onOpen={(user) => openDetails(user, false)}
                hidden={["id", "createdAt", "discordCreatedAt", "lastIp"]}
                columnPicker
            >
                <Input className="lg:w-auto lg:flex-1" aria-label="Search users" placeholder="Search by name, ID or IP" value={query} onChange={(e) => setQuery(e.target.value)} />
                <Select value={filter} onValueChange={setFilter}>
                    <SelectTrigger className="lg:w-48" aria-label="Filter by status"><SelectValue /></SelectTrigger>
                    <SelectContent>
                        {FILTERS.map((f) => (
                            <SelectItem key={f.id} value={f.id}>{f.label}</SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </DataTable>

            {opened && (
                <DetailDialog
                    title={opened.name || "(no name)"}
                    description={`Last login ${formatDate(opened.lastLoginAt)}`}
                    onClose={() => setOpenedId(null)}
                    side={<HistoryPanel userId={opened.id} onClose={() => setHistoryOpen(false)} />}
                    sideOpen={historyOpen}
                    onSideClose={() => setHistoryOpen(false)}
                    groups={[
                        [
                            ...(opened.banned ? [["Status", "Banned"] as [string, string]] : []),
                            ...(opened.unlimited
                                ? []
                                : [["Credits", opened.held ? `${opened.credits}, held because the Discord account is too new` : opened.credits] as [string, ReactNode]]),
                            ["Clips", opened.downloads],
                        ],
                        [
                            ["Unlimited", flagSwitch(opened, "unlimited", "unlimited")],
                            ["Sharing", flagSwitch(opened, "canShare", "sharing")],
                            ["Admin", flagSwitch(opened, "admin", "admin")],
                        ],
                        [
                            ["Account created", formatDate(opened.createdAt)],
                            ...(opened.discordCreatedAt ? [["Discord created", formatDate(opened.discordCreatedAt)] as [string, string]] : []),
                        ],
                        [
                            ["User ID", opened.id],
                            ["Last IP", opened.lastIp ?? "Unknown"],
                        ],
                    ]}
                    menu={opened.id !== selfId && (
                        <DropdownMenuItem variant={opened.banned ? "default" : "destructive"} onSelect={() => setConfirming({ user: opened, flag: "banned" })}>
                            <Ban /> {opened.banned ? "Unban" : "Ban"}
                        </DropdownMenuItem>
                    )}
                >
                    {!opened.unlimited && (
                        <CloseFirstButton variant="outline" disabled={busy} then={() => void openCredits(opened)}>
                            <Coins /> Credits
                        </CloseFirstButton>
                    )}
                    <Button onClick={() => setHistoryOpen(true)}>
                        <History /> History
                    </Button>
                </DetailDialog>
            )}

            <AlertDialog open={!!crediting} onOpenChange={(open) => !open && setCrediting(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Credits for {crediting?.user.name || "this user"}</AlertDialogTitle>
                        <AlertDialogDescription>
                            {crediting?.user.credits} now{validTotal && total !== crediting?.user.credits && `, ${total} after saving`}. One clip uses one credit.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    {crediting && (
                        <div className="flex flex-col gap-3">
                            <div className="flex gap-2">
                                {QUICK_ADD.map((n) => (
                                    <Button
                                        key={n}
                                        variant="secondary"
                                        className="flex-1"
                                        disabled={!validTotal}
                                        onClick={() => setCrediting({ ...crediting, total: String(total + n) })}
                                    >
                                        +{n}
                                    </Button>
                                ))}
                            </div>
                            <div className="flex flex-col gap-1.5">
                                <Label htmlFor="credit-total" className={fieldLabel}>Total credits</Label>
                                <Input
                                    id="credit-total"
                                    inputMode="numeric"
                                    autoComplete="off"
                                    value={crediting.total}
                                    onChange={(e) => setCrediting({ ...crediting, total: e.target.value })}
                                    onKeyDown={(e) => e.key === "Enter" && void saveCredits()}
                                />
                                {!validTotal && <span className="text-sm text-destructive">Enter a whole number, 0 or more.</span>}
                            </div>
                        </div>
                    )}
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <Button disabled={busy || !validTotal || total === crediting?.user.credits} onClick={() => void saveCredits()}>Save</Button>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            <AlertDialog open={!!confirming} onOpenChange={(open) => !open && setConfirming(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle className="wrap-anywhere">{question?.title.replace("{name}", () => confirming?.user.name || confirming?.user.id || "")}</AlertDialogTitle>
                        <AlertDialogDescription className="wrap-anywhere">
                            {confirming?.flag !== "canShare" && `${confirming?.user.name || confirming?.user.id}. `}{question?.text}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                            className={buttonVariants({ variant: dangerous ? "destructive" : "default" })}
                            onClick={() => confirming && void patch(confirming.user, { [confirming.flag]: turningOn })}
                        >
                            {question?.action}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}
