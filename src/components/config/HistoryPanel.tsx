import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { CloseButton } from "@/components/ui/alert-dialog";
import { buttonVariants } from "@/components/ui/button";
import { Pager } from "@/components/ui/pager";
import { formatDate, send } from "@/components/config/send";
import { clipFormat, clipRange } from "@/lib/clip-text";
import { clipTitle } from "@/lib/filenames";
import type { DownloadHistory } from "@/lib/links";

interface HistoryPanelProps {
    userId: string;
    onClose: () => void;
}

export function HistoryPanel({ userId, onClose }: HistoryPanelProps) {
    const [page, setPage] = useState(0);
    const [loaded, setLoaded] = useState<{ page: number; history: DownloadHistory } | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let current = true;
        send<DownloadHistory>(`/api/admin/users/${encodeURIComponent(userId)}/downloads?page=${page}`, "GET")
            .then((history) => current && setLoaded({ page, history }))
            .catch((err) => current && setError(err instanceof Error ? err.message : String(err)));
        return () => {
            current = false;
        };
    }, [userId, page]);

    const history = loaded?.history;

    return (
        <section aria-label="Clip history" className="flex h-full flex-col gap-3">
            <div className="flex items-center justify-between gap-3">
                <h3 className="text-lg font-heading">Clip history</h3>
                <CloseButton aria-label="Close clip history" className="-my-2 -mr-2" onClick={onClose} />
            </div>

            {error && <p className="text-sm text-destructive">Could not load the history: {error}</p>}
            {!error && !history && <p className="text-sm text-muted-foreground">Loading...</p>}
            {history?.total === 0 && <p className="text-sm text-muted-foreground">No clips yet.</p>}
            {history && history.total > 0 && (
                <ul key={loaded.page} className="min-h-0 flex-1 divide-y-2 divide-border text-sm duration-300 animate-in fade-in-0 lg:-mr-3 lg:overflow-y-auto lg:pr-3">
                    {history.rows.map((row) => (
                        <li key={row.token} className="flex items-center gap-3 py-3">
                            <div className="min-w-0 flex-1">
                                <a
                                    href={row.sourceUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title={row.name}
                                    className="block truncate font-heading underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-none"
                                >
                                    {clipTitle(row.name)}
                                </a>
                                <div className="mt-1 flex flex-wrap gap-x-5 text-muted-foreground">
                                    <span>{clipRange(row)}</span>
                                    <span>{clipFormat(row)}</span>
                                    {row.fileDownloads > 0 && <span>Downloaded {row.fileDownloads}×</span>}
                                    <span className="sm:ml-auto">{formatDate(row.createdAt)}</span>
                                </div>
                            </div>
                            {row.available && (
                                <a
                                    href={`/api/d/${row.token}`}
                                    aria-label={`Download ${row.name}`}
                                    title="Download the file"
                                    className={buttonVariants({ variant: "outline", size: "icon", className: "size-9 flex-none" })}
                                >
                                    <Download />
                                </a>
                            )}
                        </li>
                    ))}
                </ul>
            )}

            {history && history.pages > 1 && (
                <Pager page={page} pages={history.pages} total={history.total} disabled={loaded.page !== page} onPage={setPage} />
            )}
        </section>
    );
}
