"use client";

import { useState } from "react";
import { LockOpen, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DataTable, type DataColumn } from "@/components/config/DataTable";
import { CloseFirstButton, DetailDialog } from "@/components/config/DetailDialog";
import { formatDate, send } from "@/components/config/send";

export interface BlockedRow {
    ip: string;
    reason: string;
    expiresAt: string;
}

interface BlockedTabProps {
    blocked: BlockedRow[];
    onChange: (blocked: BlockedRow[]) => void;
    onFail: (title: string, err: unknown) => void;
}

export function BlockedTab({ blocked, onChange, onFail }: BlockedTabProps) {
    const [ip, setIp] = useState("");
    const [hours, setHours] = useState("24");
    const [reason, setReason] = useState("");
    const [busy, setBusy] = useState(false);
    const [openedIp, setOpenedIp] = useState<string | null>(null);
    const opened = blocked.find((row) => row.ip === openedIp);

    const add = async () => {
        setBusy(true);
        try {
            onChange(await send<BlockedRow[]>("/api/admin/blocked-ips", "POST", { ip: ip.trim(), hours: Number(hours), reason }));
            setIp("");
            setReason("");
        } catch (err) {
            onFail("Could not block IP", err);
        } finally {
            setBusy(false);
        }
    };

    const remove = (row: BlockedRow) =>
        send<BlockedRow[]>(`/api/admin/blocked-ips/${encodeURIComponent(row.ip)}`, "DELETE")
            .then(onChange)
            .catch((err) => onFail("Could not unblock IP", err));

    const columns: DataColumn<BlockedRow>[] = [
        {
            id: "ip",
            header: "IP address",
            accessorFn: (row) => row.ip,
            sortFn: "text",
            cell: ({ row: { original } }) => <span className="break-all font-heading">{original.ip}</span>,
        },
        {
            id: "expiresAt",
            header: "Until",
            accessorFn: (row) => row.expiresAt,
            sortFn: "basic",
            cell: ({ row: { original } }) => formatDate(original.expiresAt),
        },
        {
            id: "actions",
            header: "",
            enableSorting: false,
            cell: ({ row: { original } }) => (
                <div className="flex justify-end">
                    <Button variant="outline" size="sm" onClick={() => void remove(original)}>
                        <LockOpen /> Unblock
                    </Button>
                </div>
            ),
        },
    ];

    return (
        <>
            <p className="text-sm text-muted-foreground">
                A blocked IP gets an error on every load and download until the block runs out. Admin accounts are never blocked.
                One IP can be shared by many people on mobile data or office wifi, so keep blocks short.
            </p>

            <div className="grid gap-3 sm:grid-cols-[1fr_6rem]">
                <div className="flex flex-col gap-1.5">
                    <Label htmlFor="block-ip" className="text-muted-foreground text-sm">IP address</Label>
                    <Input id="block-ip" autoComplete="off" placeholder="203.0.113.7" value={ip} onChange={(e) => setIp(e.target.value)} />
                </div>
                <div className="flex flex-col gap-1.5">
                    <Label htmlFor="block-hours" className="text-muted-foreground text-sm">Hours</Label>
                    <Input id="block-hours" inputMode="numeric" value={hours} onChange={(e) => setHours(e.target.value)} />
                </div>
                <div className="flex flex-col gap-1.5 sm:col-span-2">
                    <Label htmlFor="block-reason" className="text-muted-foreground text-sm">Reason (optional)</Label>
                    <Input id="block-reason" value={reason} onChange={(e) => setReason(e.target.value)} />
                </div>
            </div>
            <div className="flex justify-end">
                <Button disabled={busy || !ip.trim()} onClick={() => void add()}>
                    <Plus /> Block
                </Button>
            </div>

            <DataTable
                columns={columns}
                data={blocked}
                rowId={(row) => row.ip}
                initialSort={[{ id: "expiresAt", desc: false }]}
                empty="No IP is blocked."
                onOpen={(row) => setOpenedIp(row.ip)}
            />

            {opened && (
                <DetailDialog
                    title={opened.ip}
                    description={`Blocked until ${formatDate(opened.expiresAt)}`}
                    onClose={() => setOpenedIp(null)}
                    groups={opened.reason ? [[["Reason", opened.reason]]] : []}
                >
                    <CloseFirstButton then={() => void remove(opened)}>
                        <LockOpen /> Unblock
                    </CloseFirstButton>
                </DetailDialog>
            )}
        </>
    );
}
