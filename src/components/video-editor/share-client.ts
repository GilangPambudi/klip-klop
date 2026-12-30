import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

export interface ShareTarget {
    token: string;
    file: string;
    title: string;
    start: string;
    end: string;
    height: number | null;
}

export class ShareRequestError extends Error {
    status: number;
    field: string | null;
    revoked: boolean;
    constructor(message: string, status: number, field: string | null, revoked: boolean) {
        super(message);
        this.status = status;
        this.field = field;
        this.revoked = revoked;
    }
}

export function useShareRequest() {
    const router = useRouter();
    return useCallback(
        async <T,>(url: string, init?: RequestInit): Promise<T> => {
            const res = await fetch(url, init);
            const data = await res.json().catch(() => ({}));
            if (res.ok) return data as T;
            if (data.maintenance) router.refresh();
            const revoked = res.status === 403 && data.notAllowed === true;
            if (revoked) {
                toast.error("You can't share clips anymore.", { id: "share-revoked" });
                router.refresh();
            }
            throw new ShareRequestError(data.error || "Something went wrong", res.status, data.field ?? null, revoked);
        },
        [router],
    );
}

export const jsonBody = (method: string, body: unknown): RequestInit => ({
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
});

export function errorText(error: unknown) {
    return error instanceof ShareRequestError ? error.message : "Something went wrong";
}

export const isRevoked = (error: unknown) => error instanceof ShareRequestError && error.revoked;

export function watchUrl(path: string) {
    return new URL(path, window.location.origin).href;
}

export async function writeClipboard(text: string) {
    try {
        await navigator.clipboard.writeText(text);
        return true;
    } catch {
        return false;
    }
}

export function formatSize(bytes: number) {
    const mb = bytes / (1024 * 1024);
    return mb >= 1024 ? `${(mb / 1024).toFixed(1)} GB` : `${mb.toFixed(1)} MB`;
}

export function shortDate(value: string | number) {
    const date = new Date(value);
    const farOff = date.getTime() - Date.now() > 364 * 86_400_000;
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric", ...(farOff && { year: "numeric" }) });
}

export function timeLeft(expiresAt: string | null) {
    if (!expiresAt) return "Forever";
    const ms = new Date(expiresAt).getTime() - Date.now();
    const hours = Math.floor(ms / 3_600_000);
    if (hours >= 24) return `${Math.floor(hours / 24)}d left`;
    return hours >= 1 ? `${hours}h left` : `${Math.max(1, Math.floor(ms / 60_000))}m left`;
}

function clock(time: string) {
    const [h, m, s] = time.split(":").map(Number);
    const ss = String(s).padStart(2, "0");
    return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

export function clipSummary({ start, end, height }: Pick<ShareTarget, "start" | "end" | "height">) {
    const range =
        start === end ? "Whole video" : end === "00:00:00" ? `${clock(start)} to the end` : `${clock(start)} to ${clock(end)}`;
    return height ? `${range}, ${height}p` : range;
}
