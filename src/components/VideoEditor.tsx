"use client";

import React, { useRef, useState } from "react";
import { toast } from "sonner";
import { ShareDialog } from "@/components/video-editor/ShareDialog";
import type { ShareTarget } from "@/components/video-editor/share-client";
import { Upload } from "lucide-react";
import { useFileDrop } from "@/components/video-editor/useFileDrop";
import { findProblem, UploadDialog } from "@/components/video-editor/UploadDialog";
import { useUpload } from "@/components/video-editor/useUpload";
import type { SharingOptions } from "@/lib/share-types";
import { Header } from "@/components/video-editor/Header";
import { Content } from "@/components/video-editor/Content";
import { Controls } from "@/components/video-editor/Controls";
import { LoginDialog } from "@/components/video-editor/LoginDialog";
import { ErrorDialog } from "@/components/video-editor/ErrorDialog";
import type { SessionUser } from "@/components/video-editor/UserMenu";
import type { UserAnnouncement } from "@/lib/db/announcements";
import { useVideoEditor } from "@/components/video-editor/useVideoEditor";

interface VideoEditorProps {
    user: SessionUser | null;
    /** Sign-in providers on offer; empty when sign-in is off (local launcher). */
    providers: string[];
    /** Site setting: preselect the best resolution at or below this. null = the highest available. */
    defaultHeight: number | null;
    previewRetries: number;
    announcements: UserAnnouncement[];
    sharing: SharingOptions | null;
}

export default function VideoEditor({ user, providers, defaultHeight, previewRetries, announcements, sharing }: VideoEditorProps) {
    const authEnabled = providers.length > 0;
    const { state, setters, actions, contentRef } = useVideoEditor(authEnabled && !user, user?.credits ?? null, defaultHeight, !!sharing);
    const { uploading, upload, cancel } = useUpload(sharing?.uploadMaxMb ?? 0, actions.loadUpload, actions.uploadFailed);
    const urlInputRef = useRef<HTMLInputElement>(null);
    const [uploadOpen, setUploadOpen] = useState(false);
    const [shareTarget, setShareTarget] = useState<ShareTarget | null>(null);

    const dropping = useFileDrop(
        (files) => {
            const problem = findProblem(files, sharing?.uploadMaxMb ?? 0);
            if (problem) actions.uploadFailed(problem);
            else upload(files[0]);
        },
        {
            // The open upload dialog has its own drop zone.
            enabled: !!sharing && !uploadOpen,
            blocked: () => !!uploading || !!document.querySelector("[role=dialog], [role=alertdialog]"),
        },
    );

    const paste = async () => {
        let text: string;
        try {
            text = await navigator.clipboard.readText();
        } catch {
            urlInputRef.current?.focus();
            toast.error("Your browser blocked pasting. Paste it yourself.");
            return;
        }
        if (!actions.pasteLink(text.trim())) toast.error("There is no link in your clipboard. Copy a video link first.");
    };

    const emptyAction = uploading
        ? null
        : sharing
          ? { kind: "upload" as const, run: () => setUploadOpen(true) }
          : { kind: "paste" as const, run: () => void paste() };

    return (
        <div className="flex flex-col gap-3 lg:h-full">
            {dropping && (
                <div className="pointer-events-none fixed inset-0 z-50 bg-background/90 p-4 animate-in fade-in-0 duration-150">
                    <div className="flex h-full flex-col items-center justify-center gap-4 rounded-base border-2 border-dashed border-foreground text-center">
                        <Upload className="size-10 lg:size-16" aria-hidden="true" />
                        <p className="text-sm font-medium lg:text-lg">Drop it to upload</p>
                    </div>
                </div>
            )}
            <LoginDialog
                open={state.loginOpen}
                onOpenChange={setters.setLoginOpen}
                providers={providers}
                onBeforeRedirect={actions.saveDraft}
            />
            <ErrorDialog failure={state.failure} onClose={() => setters.setFailure(null)} />
            {sharing && (
                <ShareDialog
                    target={shareTarget}
                    sharing={sharing}
                    onClose={() => setShareTarget(null)}
                    onRefresh={actions.refreshShares}
                    onShared={actions.handleShared}
                />
            )}
            {sharing && <UploadDialog open={uploadOpen} onOpenChange={setUploadOpen} maxMb={sharing.uploadMaxMb} onUpload={upload} />}
            <Header
                source={sharing ? {
                    showingUpload: state.showingUpload,
                    uploading,
                    onLoad: actions.loadUrl,
                    onOpenUpload: () => setUploadOpen(true),
                    onCancelUpload: cancel,
                } : null}
                authEnabled={authEnabled}
                user={user}
                announcements={announcements}
                credits={state.credits}
                onLogin={() => setters.setLoginOpen(true)}
                videoUrl={state.videoUrl}
                setVideoUrl={setters.setVideoUrl}
                inputRef={urlInputRef}
                onPaste={() => void paste()}
                platformChoice={state.platformChoice}
                setPlatformChoice={setters.setPlatformChoice}
                detectedPlatform={state.detectedPlatform}
                linkUnsupported={state.linkUnsupported}
                onInputFocus={actions.handleInputFocus}
            />

            {/* grid-rows-1 = minmax(0,1fr): an `auto` row would grow with the controls and overflow 90vh. */}
            <div className="grid grid-cols-1 gap-3 lg:gap-5 lg:min-h-0 lg:flex-1 lg:grid-cols-3 lg:grid-rows-1">
                <div ref={contentRef} className="flex flex-col scroll-mt-4 lg:col-span-2 lg:h-full">
                    <Content
                        downloadedFilename={state.downloadedFilename}
                        previewUrl={state.previewUrl}
                        isProbing={state.isProbing}
                        onClosePreview={() => setters.setDownloadedFilename(null)}
                        onPlayer={actions.handlePlayer}
                        trim={state.trim}
                        loadRetries={previewRetries}
                        emptyAction={emptyAction}
                    />
                </div>

                <div className="flex flex-col lg:col-span-1 lg:h-full">
                    <Controls
                        start={state.time.start}
                        end={state.time.end}
                        setStart={{ h: setters.setStartH, m: setters.setStartM, s: setters.setStartS }}
                        setEnd={{ h: setters.setEndH, m: setters.setEndM, s: setters.setEndS }}
                        filename={state.filename}
                        setFilename={setters.setFilename}
                        heights={state.heights}
                        selectedHeight={state.selectedHeight}
                        setSelectedHeight={setters.setSelectedHeight}
                        format={state.format}
                        setFormat={setters.setFormat}
                        isProbing={state.isProbing}
                        downloadUrl={state.downloadUrl}
                        history={state.history}
                        isLocalhost={state.isLocalhost}
                        isDownloading={state.isDownloading}
                        credits={state.credits}
                        banned={user?.banned ?? false}
                        heldUntil={user?.heldUntil ?? null}
                        videoId={state.videoId}
                        downloadedFilename={state.downloadedFilename}
                        onPreview={actions.handlePreview}
                        onPreviewFile={actions.handlePreviewFile}
                        onDeleteFile={actions.handleDeleteFile}
                        onClipAgain={actions.handleClipAgain}
                        onOpenInEditor={actions.handleOpenInEditor}
                        onHistoryPage={actions.loadHistory}
                        onDownload={actions.handleDownload}
                        onOpenFolder={actions.handleOpenFolder}
                        onInputFocus={actions.handleInputFocus}
                        sharing={sharing}
                        shareable={state.shareable}
                        onShare={setShareTarget}
                        sharesVersion={state.sharesVersion}
                        onSharesChanged={actions.refreshShares}
                    />
                </div>
            </div>
        </div>
    );
}
