import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { UploadInfo } from "@/lib/share-types";

export interface Uploading {
    name: string;
    percent: number;
}

export function useUpload(maxMb: number, onLoaded: (info: UploadInfo) => void, onFailed: (message: string) => void) {
    const router = useRouter();
    const [uploading, setUploading] = useState<Uploading | null>(null);
    const xhrRef = useRef<XMLHttpRequest | null>(null);

    const upload = (file: File) => {
        if (file.size > maxMb * 1024 ** 2) {
            onFailed(`That file is ${Math.ceil(file.size / 1024 ** 2)} MB. The limit is ${maxMb} MB.`);
            return;
        }
        const xhr = new XMLHttpRequest();
        xhrRef.current = xhr;
        const progress = (percent: number) => setUploading({ name: file.name, percent });
        xhr.open("POST", "/api/uploads");
        xhr.setRequestHeader("X-Filename", encodeURIComponent(file.name));
        xhr.upload.onprogress = (e) => {
            if (e.lengthComputable) progress(Math.floor((e.loaded / e.total) * 100));
        };
        xhr.upload.onload = () => progress(100);
        xhr.onload = () => {
            setUploading(null);
            let data;
            try {
                data = JSON.parse(xhr.responseText);
            } catch {
                data = {};
            }
            if (xhr.status === 201) return onLoaded(data as UploadInfo);
            if (data.maintenance) router.refresh();
            if (xhr.status === 403 && data.notAllowed) {
                toast.error("You can't share clips anymore.", { id: "share-revoked" });
                router.refresh();
                return;
            }
            onFailed(data.error || "The upload stopped. Try again.");
        };
        xhr.onerror = () => {
            setUploading(null);
            onFailed("The upload stopped. Try again.");
        };
        xhr.onabort = () => setUploading(null);
        progress(0);
        xhr.send(file);
    };

    const cancel = () => xhrRef.current?.abort();

    return { uploading, upload, cancel };
}
