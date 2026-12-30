"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { FastForward, Loader2, Maximize, Minimize, Pause, Play, Rewind, Square, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";

interface WatchPlayerProps {
    src: string;
    poster: string;
    title: string;
    width: number;
    height: number;
    durationMs: number;
    missing: boolean;
    onFirstPlay: () => void;
}

type Status = "ready" | "loading" | "playing" | "unavailable";

const SKIP_SECONDS = 5;
const LOAD_TIMEOUT_MS = 8_000;

const iconButton = "flex h-9 w-8 flex-none sm:w-9 items-center justify-center rounded-base text-white/90 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white";

function formatTime(seconds: number) {
    const s = Math.max(0, Math.floor(seconds || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const ss = String(s % 60).padStart(2, "0");
    return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

export function WatchPlayer({ src, poster, title, width, height, durationMs, missing, onFirstPlay }: WatchPlayerProps) {
    const videoRef = useRef<HTMLVideoElement | null>(null);
    const wrapRef = useRef<HTMLDivElement | null>(null);
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const played = useRef(false);

    const [status, setStatus] = useState<Status>(missing ? "unavailable" : "ready");
    const [started, setStarted] = useState(false);
    const [paused, setPaused] = useState(true);
    const [time, setTime] = useState(0);
    const [duration, setDuration] = useState(durationMs / 1000);
    const [muted, setMuted] = useState(false);
    const [fullscreen, setFullscreen] = useState(false);

    useEffect(() => {
        const onChange = () => setFullscreen(document.fullscreenElement === wrapRef.current);
        document.addEventListener("fullscreenchange", onChange);
        return () => {
            document.removeEventListener("fullscreenchange", onChange);
            clearTimeout(timer.current);
        };
    }, []);

    const fail = () => {
        clearTimeout(timer.current);
        setStatus("unavailable");
        setStarted(false);
        videoRef.current?.pause();
    };

    const play = () => {
        const v = videoRef.current;
        if (!v) return;
        clearTimeout(timer.current);
        setStatus("loading");
        if (v.readyState < HTMLMediaElement.HAVE_METADATA) timer.current = setTimeout(fail, LOAD_TIMEOUT_MS);
        v.play().catch((error: unknown) => {
            if (!(error instanceof DOMException) || error.name !== "NotAllowedError") return;
            clearTimeout(timer.current);
            setStatus("ready");
        });
        wrapRef.current?.focus({ preventScroll: true });
    };

    const retry = () => {
        videoRef.current?.load();
        play();
    };

    const toggle = () => {
        const v = videoRef.current;
        if (!v || status === "unavailable") return;
        if (v.paused) play();
        else v.pause();
    };

    const seek = (to: number) => {
        const v = videoRef.current;
        if (v && started) v.currentTime = Math.min(Math.max(0, to), v.duration || to);
    };

    const skip = (by: number) => seek((videoRef.current?.currentTime ?? 0) + by);

    const stop = () => {
        const v = videoRef.current;
        if (!v) return;
        v.pause();
        v.currentTime = 0;
    };

    const toggleMute = () => {
        const v = videoRef.current;
        if (v) v.muted = !v.muted;
    };

    const toggleFullscreen = () => {
        if (document.fullscreenElement) void document.exitFullscreen();
        else if (wrapRef.current?.requestFullscreen) void wrapRef.current.requestFullscreen();
        else (videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null)?.webkitEnterFullscreen?.();
    };

    const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        if (event.ctrlKey || event.metaKey || event.altKey || status === "unavailable") return;
        const key = event.key.toLowerCase();
        if (key === " " && (event.target as Element).closest("button")) return;
        if (key === " " || key === "k") toggle();
        else if (key === "arrowleft") skip(-SKIP_SECONDS);
        else if (key === "arrowright") skip(SKIP_SECONDS);
        else if (key === "m") toggleMute();
        else if (key === "f") toggleFullscreen();
        else return;
        event.preventDefault();
    };

    const portrait = height > width;
    const showPlay = status === "ready" || (status === "playing" && paused);
    const progress = duration > 0 ? `${Math.min(100, (time / duration) * 100)}%` : "0%";

    return (
        <div
            ref={wrapRef}
            tabIndex={0}
            role="group"
            aria-label={`Video player: ${title}`}
            onKeyDown={onKeyDown}
            style={{
                aspectRatio: `${width} / ${height}`,
                ...(portrait && !fullscreen && { width: `min(100%, calc(80dvh * ${width / height}))` }),
            }}
            className="relative mx-auto w-full overflow-hidden rounded-base bg-black text-white select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
            <video
                ref={videoRef}
                src={src}
                poster={poster}
                playsInline
                preload="none"
                onClick={toggle}
                onPlay={() => setPaused(false)}
                onPause={() => {
                    clearTimeout(timer.current);
                    setPaused(true);
                    setStatus((s) => (s === "unavailable" ? s : started ? "playing" : "ready"));
                }}
                onPlaying={() => {
                    setStatus("playing");
                    setStarted(true);
                    setPaused(false);
                    if (!played.current) {
                        played.current = true;
                        onFirstPlay();
                    }
                }}
                onWaiting={(e) => !e.currentTarget.paused && setStatus("loading")}
                onLoadedMetadata={(e) => {
                    clearTimeout(timer.current);
                    if (Number.isFinite(e.currentTarget.duration)) setDuration(e.currentTarget.duration);
                }}
                onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
                onVolumeChange={(e) => setMuted(e.currentTarget.muted)}
                onError={fail}
                className="absolute inset-0 size-full cursor-pointer object-contain"
            />

            {!started && (
                <div
                    aria-hidden="true"
                    style={{ backgroundImage: `url("${poster}")` }}
                    className="pointer-events-none absolute inset-0 bg-contain bg-center bg-no-repeat"
                />
            )}

            {showPlay && (
                <button
                    type="button"
                    aria-label="Play"
                    onClick={play}
                    className="absolute left-1/2 top-1/2 flex size-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-sm hover:bg-black/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white animate-in fade-in-0 duration-150"
                >
                    <Play className="ml-1 size-8 fill-current" />
                </button>
            )}

            {status === "loading" && (
                <div role="status" aria-label="Loading" className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <Loader2 className="size-11 animate-spin" />
                </div>
            )}

            {status === "unavailable" && (
                <div role="alert" className="absolute left-1/2 top-1/2 flex w-[calc(100%-2rem)] max-w-[420px] -translate-x-1/2 -translate-y-1/2 flex-col gap-3 rounded-base border-2 border-border bg-background p-4 text-sm text-foreground animate-in fade-in-0 duration-200">
                    <span>This video isn&apos;t available right now. Try again in a little while.</span>
                    <Button variant="secondary" className="self-start" onClick={retry}>
                        Try again
                    </Button>
                </div>
            )}

            {started && status !== "unavailable" && (
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-3 pb-2 pt-8 animate-in fade-in-0 duration-200">
                    <div className="relative h-1.5 rounded-full bg-white/25">
                        <div className="absolute inset-y-0 left-0 rounded-full bg-white" style={{ width: progress }} aria-hidden="true" />
                        <input
                            type="range"
                            aria-label="Seek"
                            min={0}
                            max={duration || 0}
                            step={0.1}
                            value={time}
                            onChange={(e) => seek(Number(e.target.value))}
                            className="peer absolute -inset-y-2 inset-x-0 w-full cursor-pointer opacity-0"
                        />
                        <div className="pointer-events-none absolute -inset-1 rounded-full peer-focus-visible:ring-2 peer-focus-visible:ring-white" />
                    </div>

                    <div className="mt-1 flex items-center gap-0.5 text-xs">
                        <button type="button" aria-label={paused ? "Play" : "Pause"} onClick={toggle} className={iconButton}>
                            {paused ? <Play className="size-4 fill-current" /> : <Pause className="size-4 fill-current" />}
                        </button>
                        <button type="button" aria-label={`Back ${SKIP_SECONDS} seconds`} onClick={() => skip(-SKIP_SECONDS)} className={iconButton}>
                            <Rewind className="size-4 fill-current" />
                        </button>
                        <button type="button" aria-label="Stop" onClick={stop} className={iconButton}>
                            <Square className="size-3.5 fill-current" />
                        </button>
                        <button type="button" aria-label={`Forward ${SKIP_SECONDS} seconds`} onClick={() => skip(SKIP_SECONDS)} className={iconButton}>
                            <FastForward className="size-4 fill-current" />
                        </button>
                        <span className="ml-1 whitespace-nowrap tabular-nums text-white/90 sm:ml-2">
                            {formatTime(time)} / {formatTime(duration)}
                        </span>
                        <span className="flex-1" />
                        <button type="button" aria-label={muted ? "Unmute" : "Mute"} onClick={toggleMute} className={iconButton}>
                            {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
                        </button>
                        <button type="button" aria-label={fullscreen ? "Exit fullscreen" : "Fullscreen"} onClick={toggleFullscreen} className={iconButton}>
                            {fullscreen ? <Minimize className="size-4" /> : <Maximize className="size-4" />}
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
