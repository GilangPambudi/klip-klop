import { useEffect, useRef, useState } from "react";
import { FolderOpen, Upload } from "lucide-react";
import {
    AlertDialog,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const TYPES = ["video/mp4", "video/quicktime", "video/webm", "video/x-matroska"];
const EXTENSIONS = [".mp4", ".mov", ".webm", ".mkv"];

const carriesFiles = (event: DragEvent) => !!event.dataTransfer?.types.includes("Files");

function findProblem(files: File[], maxMb: number) {
    if (files.length > 1) return "Drop one video at a time.";
    const [file] = files;
    const name = file.name.toLowerCase();
    if (!TYPES.includes(file.type) && !EXTENSIONS.some((extension) => name.endsWith(extension))) {
        return "That file is not an MP4, MOV, WebM or MKV video.";
    }
    if (file.size > maxMb * 1024 ** 2) {
        return `That file is ${Math.ceil(file.size / 1024 ** 2)} MB. The limit is ${maxMb} MB.`;
    }
    return null;
}

function DropZone({ maxMb, onFile }: { maxMb: number; onFile: (file: File) => void }) {
    const inputRef = useRef<HTMLInputElement>(null);
    const [dragging, setDragging] = useState(false);
    const [problem, setProblem] = useState<string | null>(null);

    const take = (list: FileList | null | undefined) => {
        setDragging(false);
        const files = Array.from(list ?? []);
        if (files.length === 0) return;
        const found = findProblem(files, maxMb);
        setProblem(found);
        if (!found) onFile(files[0]);
    };

    useEffect(() => {
        const over = (event: DragEvent) => {
            if (!carriesFiles(event)) return;
            event.preventDefault();
            setDragging(true);
        };
        const leave = (event: DragEvent) => {
            if (!event.relatedTarget) setDragging(false);
        };
        const drop = (event: DragEvent) => {
            if (!carriesFiles(event)) return;
            event.preventDefault();
            take(event.dataTransfer?.files);
        };
        window.addEventListener("dragover", over);
        window.addEventListener("dragleave", leave);
        window.addEventListener("drop", drop);
        return () => {
            window.removeEventListener("dragover", over);
            window.removeEventListener("dragleave", leave);
            window.removeEventListener("drop", drop);
        };
    });

    return (
        <div className="flex flex-col gap-3">
            <div
                className={cn(
                    "flex min-h-56 flex-col items-center justify-center gap-4 rounded-base border-2 border-dashed border-border bg-secondary-background p-6 text-center transition-colors",
                    dragging && "border-foreground",
                )}
            >
                <Upload className={cn("size-8 transition-colors", dragging ? "text-foreground" : "text-muted-foreground")} />
                <p className="text-sm">
                    <span className="pointer-coarse:hidden">{dragging ? "Drop it to upload" : "Drag a video here"}</span>
                    <span className="hidden pointer-coarse:inline">Pick a video from this device</span>
                </p>
                <Button onClick={() => inputRef.current?.click()}>
                    <FolderOpen /> Choose file
                </Button>
                <input
                    ref={inputRef}
                    type="file"
                    accept={[...TYPES, ...EXTENSIONS].join(",")}
                    className="hidden"
                    onChange={(event) => {
                        take(event.target.files);
                        event.target.value = "";
                    }}
                />
            </div>
            {problem && (
                <p role="alert" className="text-sm text-destructive animate-in fade-in-0">
                    {problem}
                </p>
            )}
        </div>
    );
}

interface UploadDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    maxMb: number;
    onUpload: (file: File) => void;
}

export function UploadDialog({ open, onOpenChange, maxMb, onUpload }: UploadDialogProps) {
    return (
        <AlertDialog open={open} onOpenChange={onOpenChange}>
            <AlertDialogContent closeButton>
                <AlertDialogHeader>
                    <AlertDialogTitle>Upload a video</AlertDialogTitle>
                    <AlertDialogDescription>MP4, MOV, WebM or MKV, up to {maxMb} MB.</AlertDialogDescription>
                </AlertDialogHeader>
                <DropZone
                    maxMb={maxMb}
                    onFile={(file) => {
                        onOpenChange(false);
                        onUpload(file);
                    }}
                />
            </AlertDialogContent>
        </AlertDialog>
    );
}
