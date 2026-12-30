import React, { useRef } from "react";
import { ClipboardPaste, Link, LogIn, Upload, X } from "lucide-react";
import { toast } from "sonner";
import type { Uploading } from "@/components/video-editor/useUpload";
import { UserMenu, type SessionUser } from "@/components/video-editor/UserMenu";
import { Logo } from "@/components/Logo";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ModeToggle } from "@/components/mode-toggle";
import { PlatformPicker } from "@/components/video-editor/PlatformPicker";
import { PLATFORMS, platformLabel, type PlatformId } from "@/lib/platforms";
import { Announcements } from "@/components/video-editor/Announcements";
import type { UserAnnouncement } from "@/lib/db/announcements";
import type { PlatformChoice } from "@/components/video-editor/useVideoEditor";

interface HeaderProps {
    videoUrl: string;
    setVideoUrl: (url: string) => void;
    platformChoice: PlatformChoice;
    setPlatformChoice: (choice: PlatformChoice) => void;
    detectedPlatform: PlatformId | null;
    linkUnsupported: boolean;
    onInputFocus: (e: React.FocusEvent<HTMLInputElement>) => void;
    /** False on the local launcher, where there is no sign-in at all. */
    authEnabled: boolean;
    user: SessionUser | null;
    /** Live credit balance; null when the account is never charged. */
    credits: number | null;
    onLogin: () => void;
    announcements: UserAnnouncement[];
    source: SourceTools | null;
}

export interface SourceTools {
    showingUpload: boolean;
    uploading: Uploading | null;
    onLoad: () => void;
    onUpload: (file: File) => void;
    onCancelUpload: () => void;
}

const supportedNames = PLATFORMS.map((p) => p.label).join(", ");

const UPLOAD_TYPES = "video/mp4,video/quicktime,video/webm,video/x-matroska,.mp4,.mov,.webm,.mkv";

const inputButton = "absolute top-0.5 right-0.5 border-0 bg-transparent shadow-none hover:translate-x-0 hover:translate-y-0";

export function Header({ videoUrl, setVideoUrl, platformChoice, setPlatformChoice, detectedPlatform, linkUnsupported, onInputFocus, authEnabled, user, credits, onLogin, announcements, source }: HeaderProps) {
    const placeholder = platformChoice === "auto" ? "Paste a video link" : `Paste a ${platformLabel(platformChoice)} link`;
    const inputRef = useRef<HTMLInputElement>(null);
    const fileRef = useRef<HTMLInputElement>(null);
    const canLoad = !!source && !!videoUrl && !source.showingUpload;

    const paste = async () => {
        try {
            setVideoUrl((await navigator.clipboard.readText()).trim());
        } catch {
            inputRef.current?.focus();
            toast.error("Your browser blocked pasting. Paste it yourself.");
        }
    };

    return (
        <Card className="flex-none p-1">
            {/* Mobile: logo + buttons on row 1, URL wraps to row 2. Desktop: one row. */}
            <CardContent className="p-3 lg:p-5 flex flex-wrap items-center gap-3 lg:flex-nowrap lg:gap-2">
                <div className="flex items-center gap-2 flex-1 lg:flex-none">
                    <Logo />
                    <h3 className="font-bold text-base lg:text-lg">Klip-Klop</h3>                </div>

                <div className="order-last flex w-full min-w-0 flex-wrap items-center gap-2 lg:order-none lg:w-auto lg:flex-1">
                    {source?.uploading ? (
                        <div className="flex min-w-0 flex-1 items-center gap-2 animate-in fade-in-0">
                            <div className="min-w-0 flex-1 space-y-1.5">
                                <div className="flex justify-between gap-2 text-sm">
                                    <span className="truncate">{source.uploading.name}</span>
                                    <span className="flex-none text-muted-foreground tabular-nums">
                                        {source.uploading.percent < 100 ? `${source.uploading.percent}%` : "Checking…"}
                                    </span>
                                </div>
                                <div
                                    role="progressbar"
                                    aria-label="Upload"
                                    aria-valuemin={0}
                                    aria-valuemax={100}
                                    aria-valuenow={source.uploading.percent}
                                    className="h-2 overflow-hidden rounded-base bg-border"
                                >
                                    <div className="h-full bg-main transition-[width] duration-200 ease-linear" style={{ width: `${source.uploading.percent}%` }} />
                                </div>
                            </div>
                            <Button variant="outline" className="flex-none" onClick={source.onCancelUpload}>
                                <X /> Cancel
                            </Button>
                        </div>
                    ) : (
                        <>
                            <div className="relative min-w-0 flex-1">
                                <Link className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                <Input
                                    ref={inputRef}
                                    className={source ? (canLoad ? "pl-9 pr-16" : "pl-9 pr-10") : "pl-9"}
                                    placeholder={placeholder}
                                    value={videoUrl}
                                    onChange={(e) => setVideoUrl(e.target.value)}
                                    onFocus={onInputFocus}
                                    aria-invalid={linkUnsupported}
                                />
                                {source && (canLoad ? (
                                    <Button variant="outline" size="sm" className={`${inputButton} px-2 font-heading`} onClick={source.onLoad}>
                                        Load
                                    </Button>
                                ) : (
                                    <Button variant="outline" size="icon" className={`${inputButton} size-9`} title="Paste link" aria-label="Paste link" onClick={paste}>
                                        <ClipboardPaste />
                                    </Button>
                                ))}
                            </div>
                            {source && (
                                <>
                                    <Button variant="outline" size="icon" className="flex-none" title="Upload a video" aria-label="Upload a video" onClick={() => fileRef.current?.click()}>
                                        <Upload />
                                    </Button>
                                    <input
                                        ref={fileRef}
                                        type="file"
                                        accept={UPLOAD_TYPES}
                                        className="hidden"
                                        onChange={(e) => {
                                            const file = e.target.files?.[0];
                                            e.target.value = "";
                                            if (file) source.onUpload(file);
                                        }}
                                    />
                                </>
                            )}
                        </>
                    )}
                    {linkUnsupported && (
                        <p role="alert" className="w-full text-xs text-muted-foreground animate-in fade-in-0 slide-in-from-top-1">
                            This site is not supported yet. Supported: {supportedNames}.
                        </p>
                    )}
                </div>

                <div className="flex items-center gap-2 flex-none">
                    <PlatformPicker choice={platformChoice} onChoice={setPlatformChoice} detected={detectedPlatform} />
                    {/* With accounts on, the theme picker lives in the profile dialog. The local launcher has no profile, so it keeps the button. */}
                    {!authEnabled && <ModeToggle />}
                    {authEnabled && (user ? (
                        <>
                            <Announcements key={user.id} items={announcements} />
                            <UserMenu user={user} credits={credits} />
                        </>
                    ) : (
                        <Button variant="outline" size="icon" title="Log in" aria-label="Log in" onClick={onLogin}>
                            <LogIn className="h-5 w-5" />
                        </Button>
                    ))}
                </div>
            </CardContent>
        </Card>
    );
}
