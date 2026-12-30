"use client";

import { useState } from "react";
import { Copy, Download } from "lucide-react";
import { toast } from "sonner";
import { AvatarImage } from "@/components/AvatarImage";
import { Button, buttonVariants } from "@/components/ui/button";
import { WatchPlayer } from "@/components/watch/WatchPlayer";

interface WatchClipProps {
    code: string;
    title: string;
    width: number;
    height: number;
    durationMs: number;
    missing: boolean;
    allowDownload: boolean;
    views: number;
    created: string;
    timeLeft: string;
    owner: { name: string; image: string | null } | null;
}

export function WatchClip({ code, title, width, height, durationMs, missing, allowDownload, views: initialViews, created, timeLeft, owner }: WatchClipProps) {
    const [views, setViews] = useState(initialViews);
    const base = `/v/${code}`;

    const countView = async () => {
        try {
            const res = await fetch(`${base}/view`, { method: "POST" });
            if (!res.ok) return;
            const data = (await res.json()) as { views?: number };
            if (typeof data.views === "number") setViews(data.views);
        } catch {
            return;
        }
    };

    const copyLink = async () => {
        try {
            await navigator.clipboard.writeText(`${window.location.origin}${base}`);
            toast.success("Link copied");
        } catch {
            toast.error("Could not copy the link");
        }
    };

    return (
        <>
            <WatchPlayer
                src={`${base}/video`}
                poster={`${base}/thumb.jpg`}
                title={title}
                width={width}
                height={height}
                durationMs={durationMs}
                missing={missing}
                onFirstPlay={() => void countView()}
            />
            <h1 className="text-xl font-heading wrap-anywhere">{title}</h1>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                    {owner && (
                        <div className="flex size-10 flex-none items-center justify-center overflow-hidden rounded-base border-2 border-border bg-secondary-background">
                            <AvatarImage src={owner.image} />
                        </div>
                    )}
                    <div className="flex min-w-0 flex-col gap-0.5">
                        {owner && <span className="font-heading wrap-anywhere">{owner.name}</span>}
                        <div className="flex flex-wrap gap-x-4 text-xs text-muted-foreground">
                            {views > 0 && <span>{views === 1 ? "1 view" : `${views} views`}</span>}
                            <span>{created}</span>
                            <span>{timeLeft}</span>
                        </div>
                    </div>
                </div>
                <div className="flex gap-2 *:flex-1 sm:*:w-40 sm:*:flex-none">
                    <Button variant={allowDownload ? "outline" : "default"} onClick={() => void copyLink()}>
                        <Copy /> Copy link
                    </Button>
                    {allowDownload && (
                        <a href={`${base}/video?download`} className={buttonVariants()}>
                            <Download /> Download
                        </a>
                    )}
                </div>
            </div>
        </>
    );
}
