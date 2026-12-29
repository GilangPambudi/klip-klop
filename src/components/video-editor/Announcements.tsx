"use client";

import { useState } from "react";
import { Bell } from "lucide-react";
import {
    AlertDialog,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { UserAnnouncement } from "@/lib/db/announcements";

export function Announcements({ items }: { items: UserAnnouncement[] }) {
    const [readIds, setReadIds] = useState<number[]>([]);
    const unread = items.filter((a) => !a.read && !readIds.includes(a.id));
    const [open, setOpen] = useState(unread.length > 0);
    const [shown, setShown] = useState(unread);

    if (items.length === 0) return null;

    const show = () => {
        setShown(items);
        setOpen(true);
    };

    const close = () => {
        setOpen(false);
        const seen = shown.filter((a) => unread.includes(a)).map((a) => a.id);
        if (seen.length === 0) return;
        setReadIds((ids) => [...ids, ...seen]);
        void fetch("/api/announcements", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ read: seen }),
            keepalive: true,
        }).catch(() => {});
    };

    const label = unread.length > 0 ? `Announcements, ${unread.length} new` : "Announcements";

    return (
        <>
            <Button variant="outline" size="icon" className="relative" title={label} aria-label={label} onClick={show}>
                <Bell className="size-5" />
                {unread.length > 0 && <span className="absolute top-1.5 right-1.5 size-2.5 rounded-full bg-destructive animate-in zoom-in-50" />}
            </Button>

            <AlertDialog open={open} onOpenChange={(next) => !next && close()}>
                <AlertDialogContent closeButton size="md">
                    <AlertDialogHeader>
                        <AlertDialogTitle>Announcements</AlertDialogTitle>
                        <AlertDialogDescription className="sr-only">News from Klip-Klop</AlertDialogDescription>
                    </AlertDialogHeader>
                    <div className="divide-y-2 divide-border">
                        {shown.map((a) => (
                            <article key={a.id} className="flex flex-col gap-1.5 py-4 first:pt-0 last:pb-0">
                                <div className="flex items-start justify-between gap-3">
                                    <h4 className="font-heading wrap-anywhere">{a.title}</h4>
                                    {a.credits > 0 && <Badge>+{a.credits} {a.credits === 1 ? "credit" : "credits"}</Badge>}
                                </div>
                                {a.body && <p className="text-sm whitespace-pre-line wrap-anywhere">{a.body}</p>}
                                <p className="text-sm text-muted-foreground" suppressHydrationWarning>
                                    {new Date(a.createdAt).toLocaleDateString(undefined, { dateStyle: "medium" })}
                                </p>
                            </article>
                        ))}
                    </div>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}
