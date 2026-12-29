"use client";

import { useEffect, useState } from "react";
import { Megaphone, Power } from "lucide-react";
import { toast } from "sonner";
import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { DataTable, type DataColumn } from "@/components/config/DataTable";
import { DetailDialog } from "@/components/config/DetailDialog";
import { fieldLabel, Section } from "@/components/config/Section";
import { formatDate, formatShortDate, send } from "@/components/config/send";
import type { UserRow } from "@/components/config/UsersTab";
import { MAX_BONUS, MAX_DAYS } from "@/lib/announcement-input";
import type { listAnnouncements } from "@/lib/db/announcements";

type AnnouncementList = Awaited<ReturnType<typeof listAnnouncements>>;
type AnnouncementRow = AnnouncementList["rows"][number];

const EVERYONE = "everyone";
const EMPTY = { audience: EVERYONE, title: "", body: "", credits: "0", days: "" };

const plural = (count: number, word: string) => `${count} ${count === 1 ? word : `${word}s`}`;

const statusOf = (row: AnnouncementRow) =>
    row.expiresAt && new Date(row.expiresAt) <= new Date() ? "Ended" : row.active ? "On" : "Off";

const inRange =(text: string, min: number, max: number) =>
    /^\d+$/.test(text.trim()) && Number(text) >= min && Number(text) <= max;

interface AnnouncementsTabProps {
    users: UserRow[];
    onCredited: () => void;
    onFail: (title: string, err: unknown) => void;
}

export function AnnouncementsTab({ users, onCredited, onFail }: AnnouncementsTabProps) {
    const [list, setList] = useState<AnnouncementList | null>(null);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [form, setForm] = useState(EMPTY);
    const [busy, setBusy] = useState(false);
    const [confirming, setConfirming] = useState(false);
    const [opened, setOpened] = useState<AnnouncementRow | null>(null);

    useEffect(() => {
        send<AnnouncementList>("/api/admin/announcements", "GET")
            .then(setList)
            .catch((err) => setLoadError(err instanceof Error ? err.message : String(err)));
    }, []);

    const field = (name: keyof typeof EMPTY) => (value: string) => setForm((f) => ({ ...f, [name]: value }));

    const target = users.find((u) => u.id === form.audience);
    const targetName = target ? target.name || target.id : "everyone with an account";
    const creditsOk = inRange(form.credits, 0, MAX_BONUS);
    const daysOk = !form.days.trim() || inRange(form.days, 1, MAX_DAYS);
    const credits = Number(form.credits);
    const recipients = target ? 1 : (list?.eligible ?? 0);

    const review = async () => {
        setBusy(true);
        try {
            setList(await send<AnnouncementList>("/api/admin/announcements", "GET"));
            setConfirming(true);
        } catch (err) {
            onFail("Could not check who gets it", err);
        } finally {
            setBusy(false);
        }
    };

    const publish = async () => {
        setBusy(true);
        try {
            const { credited, ...next } = await send<AnnouncementList & { credited: number }>("/api/admin/announcements", "POST", {
                title: form.title,
                body: form.body,
                userId: target?.id ?? null,
                credits,
                days: form.days.trim() ? Number(form.days) : null,
            });
            setList(next);
            setForm(EMPTY);
            setConfirming(false);
            if (credited > 0) onCredited();
            toast.success(credited > 0 ? `Announced, ${plural(credits, "credit")} added to ${plural(credited, "account")}` : "Announced");
        } catch (err) {
            onFail("Could not announce", err);
        } finally {
            setBusy(false);
        }
    };

    const toggle = async (row: AnnouncementRow) => {
        setBusy(true);
        try {
            setList(await send<AnnouncementList>(`/api/admin/announcements/${row.id}`, "PATCH", { active: !row.active }));
        } catch (err) {
            onFail(`Could not turn the announcement ${row.active ? "off" : "on"}`, err);
        } finally {
            setBusy(false);
        }
    };

    const columns: DataColumn<AnnouncementRow>[] = [
        {
            id: "title",
            header: "Announcement",
            accessorFn: (row) => row.title.toLowerCase(),
            sortFn: "text",
            cell: ({ row: { original } }) => <span className="font-heading wrap-anywhere lg:block lg:max-w-64 lg:truncate xl:max-w-lg">{original.title}</span>,
        },
        {
            id: "audience",
            header: "For",
            accessorFn: (row) => row.userName ?? "",
            sortFn: "text",
            cell: ({ row: { original } }) =>
                original.userId === null ? "Everyone" : <span className="wrap-anywhere lg:block lg:max-w-48 lg:truncate">{original.userName || original.userId}</span>,
        },
        {
            id: "credits",
            header: "Bonus",
            accessorFn: (row) => row.credits,
            sortFn: "basic",
            cell: ({ row: { original } }) => (original.credits > 0 ? `+${original.credits}` : "None"),
        },
        {
            id: "status",
            header: "Status",
            accessorFn: statusOf,
            sortFn: "text",
            cell: ({ row: { original } }) => (
                <Badge variant={statusOf(original) === "On" ? "default" : "outline"} className="min-w-16">{statusOf(original)}</Badge>
            ),
        },
        {
            id: "createdAt",
            header: "Sent",
            accessorFn: (row) => row.createdAt,
            sortFn: "basic",
            cell: ({ row: { original } }) => formatShortDate(original.createdAt),
        },
        {
            id: "actions",
            header: "",
            enableSorting: false,
            cell: ({ row: { original } }) =>
                statusOf(original) !== "Ended" && (
                    <div className="flex justify-end">
                        <Button variant="outline" size="sm" className="min-w-30" disabled={busy} onClick={() => void toggle(original)}>
                            <Power /> {original.active ? "Turn off" : "Turn on"}
                        </Button>
                    </div>
                ),
        },
    ];

    return (
        <>
            <Section title="New announcement" hint="Opens once as a dialog for each signed-in user, then stays behind the bell in the editor.">
                <div className="grid gap-3 sm:grid-cols-3">
                    <div className="flex flex-col gap-1.5">
                        <Label className={fieldLabel}>For</Label>
                        <Select value={form.audience} onValueChange={field("audience")}>
                            <SelectTrigger aria-label="For"><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value={EVERYONE}>Everyone</SelectItem>
                                {users.map((u) => (
                                    <SelectItem key={u.id} value={u.id}>{u.name || u.id}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="flex flex-col gap-1.5">
                        <Label htmlFor="announce-credits" className={fieldLabel}>Bonus credits (0 = none)</Label>
                        <Input id="announce-credits" inputMode="numeric" autoComplete="off" aria-invalid={!creditsOk} value={form.credits} onChange={(e) => field("credits")(e.target.value)} />
                        {!creditsOk && <span className="text-sm text-destructive">A whole number from 0 to {MAX_BONUS}.</span>}
                    </div>
                    <div className="flex flex-col gap-1.5">
                        <Label htmlFor="announce-days" className={fieldLabel}>Show for days (optional)</Label>
                        <Input id="announce-days" inputMode="numeric" autoComplete="off" placeholder="Until turned off" aria-invalid={!daysOk} value={form.days} onChange={(e) => field("days")(e.target.value)} />
                        {!daysOk && <span className="text-sm text-destructive">A whole number from 1 to {MAX_DAYS}.</span>}
                    </div>
                </div>
                <div className="flex flex-col gap-1.5">
                    <Label htmlFor="announce-title" className={fieldLabel}>Title</Label>
                    <Input id="announce-title" maxLength={100} placeholder="10 free credits" value={form.title} onChange={(e) => field("title")(e.target.value)} />
                </div>
                <div className="flex flex-col gap-1.5">
                    <Label htmlFor="announce-body" className={fieldLabel}>Message (optional)</Label>
                    <Textarea id="announce-body" rows={3} maxLength={1000} value={form.body} onChange={(e) => field("body")(e.target.value)} />
                </div>
                <div className="flex justify-end">
                    <Button className="max-sm:w-full" disabled={busy || !form.title.trim() || !creditsOk || !daysOk} onClick={() => void review()}>
                        <Megaphone /> Announce
                    </Button>
                </div>
            </Section>

            {list ? (
                <DataTable
                    columns={columns}
                    data={list.rows}
                    rowId={(row) => String(row.id)}
                    initialSort={[{ id: "createdAt", desc: true }]}
                    empty="No announcements yet."
                    onOpen={setOpened}
                />
            ) : (
                <p className={loadError ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>
                    {loadError ? `Could not load the announcements: ${loadError}` : "Loading..."}
                </p>
            )}

            {opened && (
                <DetailDialog
                    title={opened.title}
                    description={`Sent to ${opened.userId === null ? "everyone" : opened.userName || opened.userId} on ${formatDate(opened.createdAt)}`}
                    onClose={() => setOpened(null)}
                    groups={[
                        opened.body ? [["Message", opened.body]] : [],
                        [
                            ...(opened.credits > 0 ? [["Bonus", `+${plural(opened.credits, "credit")}`] as [string, string]] : []),
                            ["Read by", plural(opened.reads, "user")],
                            ["Status", statusOf(opened)],
                            [statusOf(opened) === "Ended" ? "Ended" : "Until", opened.expiresAt ? formatDate(opened.expiresAt) : "Turned off by hand"],
                        ],
                    ]}
                />
            )}

            <AlertDialog open={confirming} onOpenChange={setConfirming}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Announce to {targetName}?</AlertDialogTitle>
                        <AlertDialogDescription className="wrap-anywhere">
                            &quot;{form.title.trim()}&quot;{" "}
                            {credits > 0
                                ? `adds ${plural(credits, "credit")} to ${plural(recipients, "account")} right away, ${credits * recipients} in total.${target ? "" : " Unlimited, banned and held accounts get no credits and do not see it."}`
                                : "comes without credits."}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <Button disabled={busy} onClick={() => void publish()}>
                            <Megaphone /> {busy ? "Sending..." : "Announce"}
                        </Button>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

        </>
    );
}
