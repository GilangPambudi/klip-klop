import { useEffect, useState } from "react";

const carriesFiles = (event: DragEvent) => !!event.dataTransfer?.types.includes("Files");

interface FileDropOptions {
    enabled?: boolean;
    /** Checked on every move: true refuses the file, and the browser does not open it either. */
    blocked?: () => boolean;
}

/** Takes files dropped anywhere on the page. Returns true while one is being dragged over it. */
export function useFileDrop(onFiles: (files: File[]) => void, { enabled = true, blocked }: FileDropOptions = {}) {
    const [dragging, setDragging] = useState(false);

    useEffect(() => {
        if (!enabled) return;
        const over = (event: DragEvent) => {
            if (!carriesFiles(event)) return;
            event.preventDefault();
            const refused = blocked?.() ?? false;
            if (refused && event.dataTransfer) event.dataTransfer.dropEffect = "none";
            setDragging(!refused);
        };
        const leave = (event: DragEvent) => {
            if (!event.relatedTarget) setDragging(false);
        };
        const drop = (event: DragEvent) => {
            if (!carriesFiles(event)) return;
            event.preventDefault();
            setDragging(false);
            const files = Array.from(event.dataTransfer?.files ?? []);
            if (files.length > 0 && !blocked?.()) onFiles(files);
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

    return enabled && dragging;
}
