"use client";

import React from "react";
import { ClipboardPaste, Loader2, Play, Upload, X } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { supportedNames } from "@/lib/platforms";
import { VideoPlayer, type PlayerHandle } from "@/components/video-editor/VideoPlayer";

interface ContentProps {
    downloadedFilename: string | null;
    /** Direct stream URL (yt-dlp -g), no YouTube iframe. */
    previewUrl: string;
    /** True while the video info + preview stream are being resolved. */
    isProbing: boolean;
    onClosePreview: () => void;
    onPlayer?: (player: PlayerHandle | null) => void;
    /** Trim range in seconds, marked on the source preview's progress bar. */
    trim: { start: number; end: number };
    loadRetries: number;
    /** What pressing the empty area does; null while an upload is running. */
    emptyAction: { kind: "upload" | "paste"; run: () => void } | null;
}

export function Content({ downloadedFilename, previewUrl, isProbing, onClosePreview, onPlayer, trim, loadRetries, emptyAction }: ContentProps) {
    const src = downloadedFilename
        ? `/api/video?file=${downloadedFilename}`
        : previewUrl;

    // Black only behind an actual video; empty/loading states follow the theme.
    const playing = !isProbing && !!src;
    const uploads = emptyAction?.kind === "upload";
    const EmptyIcon = uploads ? Upload : ClipboardPaste;

    return (
        <Card className={`aspect-video w-full overflow-hidden p-0 flex items-center justify-center relative lg:aspect-auto lg:flex-1 ${playing ? "bg-black border-0" : "bg-secondary-background"}`}>
            {isProbing ? (
                <div className="animate-in fade-in-0 duration-300 flex h-full w-full flex-col items-center justify-center gap-3 text-muted-foreground">
                    <Loader2 className="h-10 w-10 animate-spin" />
                    <p className="text-sm font-medium">Loading video…</p>
                </div>
            ) : src ? (
                <VideoPlayer
                    src={src}
                    className="absolute inset-0 h-full w-full animate-in fade-in-0 duration-300"
                    onPlayer={onPlayer}
                    loadRetries={loadRetries}
                    // A finished download is already the clip, so only the source shows the range.
                    range={downloadedFilename ? undefined : trim}
                />
            ) : emptyAction ? (
                <button
                    type="button"
                    onClick={emptyAction.run}
                    className="absolute inset-0 flex cursor-pointer flex-col items-center justify-center p-4 text-center text-muted-foreground transition-colors hover:text-foreground focus-visible:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-foreground"
                >
                    <EmptyIcon className="mb-2 size-10 lg:mb-4 lg:size-16" aria-hidden="true" />
                    <span className="text-sm font-medium lg:text-lg">
                        <span className="pointer-coarse:hidden">Click</span>
                        <span className="hidden pointer-coarse:inline">Tap</span>
                        {uploads ? " to upload a video" : " to paste a link"}
                    </span>
                    <span className="mt-1 text-xs lg:text-sm">{uploads ? "or paste a link above" : supportedNames}</span>
                </button>
            ) : (
                <div className="aspect-video w-full h-full max-h-full">
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-muted-foreground pointer-events-none">
                        <Play className="w-10 h-10 mb-2 opacity-50 lg:w-16 lg:h-16 lg:mb-4" />
                        <p className="text-sm font-medium lg:text-lg">Load video to start</p>
                    </div>
                </div>
            )}

            {downloadedFilename && (
                <Button
                    size="sm"
                    variant="secondary"
                    className="absolute top-4 right-4 animate-in fade-in-0"
                    onClick={onClosePreview}
                >
                    <X className="w-4 h-4 mr-2" /> Close Preview
                </Button>
            )}
        </Card>
    );
}
