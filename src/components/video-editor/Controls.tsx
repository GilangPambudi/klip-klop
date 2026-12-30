import React, { useState } from "react";
import { Activity, Play, Download, Loader2, FolderOpen, Copy, History, Scissors, Share2 } from "lucide-react";
import { SharedClips } from "@/components/video-editor/SharedClips";
import type { ShareTarget } from "@/components/video-editor/share-client";
import type { SharingOptions } from "@/lib/share-types";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AUDIO_FORMATS, isAudioFormat, type MediaFormat } from "@/lib/formats";
import type { DownloadHistory, HistoryRow } from "@/lib/links";
import { ClipHistory } from "@/components/video-editor/ClipHistory";
import { heldLabel } from "@/components/video-editor/UserMenu";

interface TimeState {
  h: string;
  m: string;
  s: string;
}

interface ControlsProps {
  start: TimeState;
  end: TimeState;
  setStart: {
    h: (v: string) => void;
    m: (v: string) => void;
    s: (v: string) => void;
  };
  setEnd: {
    h: (v: string) => void;
    m: (v: string) => void;
    s: (v: string) => void;
  };
  filename: string;
  setFilename: (v: string) => void;
  heights: number[];
  selectedHeight: string;
  setSelectedHeight: (v: string) => void;
  format: MediaFormat;
  setFormat: (v: MediaFormat) => void;
  isProbing: boolean;
  downloadUrl: string | null;
  history: DownloadHistory;
  isLocalhost: boolean;
  isDownloading: boolean;
  /** Credits left; null when downloads are not charged (unlimited, signed out, local). */
  credits: number | null;
  /** The signed-in account may not download. */
  banned: boolean;
  heldUntil: string | null;
  videoId: string;
  downloadedFilename: string | null;
  onPreview: () => void;
  onPreviewFile: (file: string) => void;
  onDeleteFile: (row: HistoryRow) => void;
  onClipAgain: (row: HistoryRow) => void;
  onOpenInEditor: (row: HistoryRow) => void;
  onHistoryPage: (page: number) => void;
  onDownload: () => void;
  onOpenFolder: () => void;
  onInputFocus: (e: React.FocusEvent<HTMLInputElement>) => void;
  sharing: SharingOptions | null;
  shareable: ShareTarget | null;
  onShare: (target: ShareTarget) => void;
  sharesVersion: number;
  onSharesChanged: () => void;
}

export function Controls({
  start,
  end,
  setStart,
  setEnd,
  filename,
  setFilename,
  heights,
  selectedHeight,
  setSelectedHeight,
  format,
  setFormat,
  isProbing,
  downloadUrl,
  history,
  isLocalhost,
  isDownloading,
  credits,
  banned,
  heldUntil,
  videoId,
  downloadedFilename,
  onPreview,
  onPreviewFile,
  onDeleteFile,
  onClipAgain,
  onOpenInEditor,
  onHistoryPage,
  onDownload,
  onOpenFolder,
  onInputFocus,
  sharing,
  shareable,
  onShare,
  sharesVersion,
  onSharesChanged,
}: ControlsProps) {
  const copyLink = (url: string) => {
    navigator.clipboard.writeText(new URL(url, window.location.origin).href);
    toast.success("Link copied to clipboard");
  };
  const [tab, setTab] = useState("trim");
  const triggerClass = sharing ? "min-w-0 px-0.5 text-sm" : "text-sm";
  const iconClass = sharing ? "hidden size-4 @min-[20rem]:block" : "size-4";
  const blockedReason = banned
    ? "Account banned"
    : credits !== 0
      ? null
      : heldUntil
        ? heldLabel(heldUntil)
        : "No credits left";

  return (
    <Card className="flex flex-col overflow-hidden p-3 lg:h-full lg:p-4">
      <Tabs value={!sharing && tab === "shared" ? "trim" : tab} onValueChange={setTab} className="flex min-h-0 flex-1 flex-col">
        <TabsList className={`grid w-full flex-none ${sharing ? "@container grid-cols-3" : "grid-cols-2"}`}>
          <TabsTrigger value="trim" className={triggerClass}>
            <Activity className={iconClass} /> Controls
          </TabsTrigger>
          <TabsTrigger value="history" className={triggerClass}>
            <History className={iconClass} /> History
          </TabsTrigger>
          {sharing && (
            <TabsTrigger value="shared" className={triggerClass}>
              <Share2 className={iconClass} /> Shared
            </TabsTrigger>
          )}
        </TabsList>

        {/* Desktop: both panels fill the card and scroll inside it. Mobile: the page scrolls. */}
        <TabsContent value="trim" className="min-h-0 lg:flex-1">
          {/* The scroll area bleeds into the card padding: 4px left so focus rings are not
              clipped, and the full right padding so the scrollbar sits beside the fields, not on them. */}
          <ScrollArea className="lg:-ml-1 lg:-mr-4">
            <div data-tab-content className="space-y-4 py-3 lg:space-y-5 lg:py-4 lg:pl-1 lg:pr-1.5 lg:pointer-coarse:pr-4">
              <p className="text-muted-foreground text-sm">
                Leave Start and End at 0 to clip the whole video.
              </p>

              <div className="grid grid-cols-[5rem_minmax(0,1fr)] items-center gap-2 lg:block lg:space-y-2">
                <Label className="text-muted-foreground text-sm">Start Time</Label>
                <div className="flex min-w-0 items-center gap-2">
                  <Input
                    onFocus={onInputFocus}
                    type="number"
                    min="0"
                    value={start.h}
                    onChange={(e) => setStart.h(e.target.value)}
                    className="text-center"
                    placeholder="HH"
                  />
                  <span className="text-muted-foreground font-bold">:</span>
                  <Input
                    onFocus={onInputFocus}
                    type="number"
                    min="0"
                    max="59"
                    value={start.m}
                    onChange={(e) => setStart.m(e.target.value)}
                    className="text-center"
                    placeholder="MM"
                  />
                  <span className="text-muted-foreground font-bold">:</span>
                  <Input
                    onFocus={onInputFocus}
                    type="number"
                    min="0"
                    max="59"
                    value={start.s}
                    onChange={(e) => setStart.s(e.target.value)}
                    className="text-center"
                    placeholder="SS"
                  />
                </div>
              </div>

              <div className="grid grid-cols-[5rem_minmax(0,1fr)] items-center gap-2 lg:block lg:space-y-2">
                <Label className="text-muted-foreground text-sm">End Time</Label>
                <div className="flex min-w-0 items-center gap-2">
                  <Input
                    onFocus={onInputFocus}
                    type="number"
                    min="0"
                    value={end.h}
                    onChange={(e) => setEnd.h(e.target.value)}
                    className="text-center"
                    placeholder="HH"
                  />
                  <span className="text-muted-foreground font-bold">:</span>
                  <Input
                    onFocus={onInputFocus}
                    type="number"
                    min="0"
                    max="59"
                    value={end.m}
                    onChange={(e) => setEnd.m(e.target.value)}
                    className="text-center"
                    placeholder="MM"
                  />
                  <span className="text-muted-foreground font-bold">:</span>
                  <Input
                    onFocus={onInputFocus}
                    type="number"
                    min="0"
                    max="59"
                    value={end.s}
                    onChange={(e) => setEnd.s(e.target.value)}
                    className="text-center"
                    placeholder="SS"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-muted-foreground text-sm">Filename</Label>
                <Input
                  placeholder="From the video title"
                  value={filename}
                  onChange={(e) => setFilename(e.target.value)}
                />
              </div>

              {/* Format + quality side by side, like clipscutter; both values are short. */}
              <div className="grid grid-cols-2 gap-3">
              <div className="min-w-0 space-y-2">
                <Label className="text-muted-foreground text-sm">Format</Label>
                <Select
                  value={format}
                  onValueChange={(v) => setFormat(v as MediaFormat)}
                  disabled={isProbing || !videoId}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectLabel className="text-xs text-muted-foreground">Video</SelectLabel>
                      <SelectItem value="mp4">MP4</SelectItem>
                    </SelectGroup>
                    <SelectGroup>
                      <SelectLabel className="text-xs text-muted-foreground">Audio</SelectLabel>
                      {AUDIO_FORMATS.map((f) => (
                        <SelectItem key={f} value={f}>
                          {f.toUpperCase()}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>

              <div className="min-w-0 space-y-2">
                <Label className="text-muted-foreground text-sm">Quality</Label>
                {isAudioFormat(format) ? (
                  // YouTube audio tops out around 128–160 kbps, so "best" is the only useful choice.
                  <Select value="best" disabled>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="best">Best</SelectItem>
                    </SelectContent>
                  </Select>
                ) : (
                  <Select
                    value={selectedHeight}
                    onValueChange={setSelectedHeight}
                    disabled={isProbing || !videoId}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder={isProbing ? "Loading..." : "Best"} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="best">Best available</SelectItem>
                      {heights.map((h) => (
                        <SelectItem key={h} value={String(h)}>
                          {h}p
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
              </div>

              {downloadUrl && (
                <div className="animate-in fade-in-0 slide-in-from-top-2 duration-300 space-y-2 rounded-base border-2 border-border p-3">
                  <p className="text-sm font-heading">Your clip is ready</p>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="secondary" size="sm" className="min-w-fit flex-1" asChild>
                      <a href={downloadUrl} download>
                        <Download /> Download
                      </a>
                    </Button>
                    <Button variant="outline" size="sm" className="min-w-fit flex-1" onClick={() => copyLink(downloadUrl)}>
                      <Copy /> Copy link
                    </Button>
                  </div>
                </div>
              )}

              {/* Mobile: a bar fixed to the bottom of the viewport. Desktop: inline at the end of the panel. */}
              <div className="fixed inset-x-0 bottom-0 z-40 flex gap-2 border-t-2 border-border bg-secondary-background p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:static lg:z-auto lg:flex-wrap lg:gap-3 lg:border-0 lg:bg-transparent lg:p-0 lg:pt-1">
                {isLocalhost && (
                  <Button
                    variant="outline"
                    size="icon"
                    className="flex-none lg:hidden"
                    aria-label="Open folder"
                    onClick={onOpenFolder}
                  >
                    <FolderOpen />
                  </Button>
                )}
                <Button
                  variant="secondary"
                  className="flex-none lg:min-w-fit lg:flex-1"
                  onClick={onPreview}
                  disabled={!!downloadedFilename}
                >
                  <Play /> Preview
                </Button>
                {sharing && shareable ? (
                  <Button
                    className="min-w-0 flex-1 lg:min-w-fit"
                    onClick={() => onShare(shareable)}
                    disabled={!sharing.configured}
                  >
                    <Share2 />
                    <span className="truncate">{sharing.configured ? "Share" : "Storage is not set up"}</span>
                  </Button>
                ) : (
                <Button
                  className="min-w-0 flex-1 lg:min-w-fit"
                  onClick={onDownload}
                  disabled={isDownloading || !videoId || !!blockedReason}
                >
                  {/* The balance sits where it gets spent; null = not charged, so nothing to show. */}
                  {blockedReason ?? (
                    <>
                      {isDownloading ? <Loader2 className="animate-spin" /> : <Scissors />}
                      Clip
                      {credits !== null && <span className="opacity-70">{credits} left</span>}
                    </>
                  )}
                </Button>
                )}

                {isLocalhost && (
                  <Button
                    variant="outline"
                    className="hidden w-full lg:inline-flex"
                    onClick={onOpenFolder}
                  >
                    <FolderOpen /> Open Folder
                  </Button>
                )}
              </div>
            </div>
          </ScrollArea>
        </TabsContent>

        <TabsContent value="history" className="min-h-0 lg:flex-1">
          <ScrollArea className="lg:-ml-1.5 lg:-mr-4">
            <div className="py-3 lg:py-4 lg:pl-1.5 lg:pr-1.5 lg:pointer-coarse:pr-4">
              <ClipHistory
                history={history}
                credits={credits}
                blockedReason={blockedReason}
                isClipping={isDownloading}
                onPage={onHistoryPage}
                onCopy={copyLink}
                onPreview={onPreviewFile}
                onDelete={onDeleteFile}
                onClipAgain={onClipAgain}
                onOpenInEditor={(row) => {
                  setTab("trim");
                  onOpenInEditor(row);
                }}
                sharing={sharing}
                onShare={onShare}
              />
            </div>
          </ScrollArea>
        </TabsContent>

        {sharing && (
          <TabsContent value="shared" className="min-h-0 lg:flex-1">
            <ScrollArea className="lg:-ml-1.5 lg:-mr-4">
              <div className="py-3 lg:py-4 lg:pl-1.5 lg:pr-1.5 lg:pointer-coarse:pr-4">
                <SharedClips version={sharesVersion} onChanged={onSharesChanged} onCopy={copyLink} />
              </div>
            </ScrollArea>
          </TabsContent>
        )}
      </Tabs>
    </Card>
  );
}
