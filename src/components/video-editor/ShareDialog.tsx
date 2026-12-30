"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Circle, Copy, ExternalLink, Loader2, Share2, X } from "lucide-react";
import { toast } from "sonner";
import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    canSubmit,
    fieldErrors,
    keepChoice,
    keepOf,
    ShareFields,
    useCodeCheck,
    type FieldErrors,
    type ShareValues,
} from "@/components/video-editor/ShareFields";
import {
    clipSummary,
    errorText,
    isRevoked,
    jsonBody,
    ShareRequestError,
    shortDate,
    useShareRequest,
    watchUrl,
    writeClipboard,
    type ShareTarget,
} from "@/components/video-editor/share-client";
import { keepMs } from "@/lib/share-rules";
import type { ShareProgress, ShareRow, ShareStage, SharingOptions } from "@/lib/share-types";

const KEEP_KEY = "klip-klop-share-keep";
const POLL_MS = 700;
const MAX_MISSED_POLLS = 20;

interface Job {
    step: "running" | "failed" | "done";
    values: ShareValues;
    id: number | null;
    stage: ShareStage;
    percent: number;
    error: string;
    codeTaken: boolean;
    share: ShareRow | null;
    copied: boolean;
}

interface Run {
    cancelling: boolean;
    cancelled: boolean;
}

interface Draft {
    token: string;
    values: ShareValues;
    errors: FieldErrors;
}

interface ShareDialogProps {
    target: ShareTarget | null;
    sharing: SharingOptions;
    onClose: () => void;
    onRefresh: () => void;
    onShared: (target: ShareTarget) => void;
}

function initialValues(target: ShareTarget, defaultKeep: string): ShareValues {
    let keep = defaultKeep;
    try {
        const saved = localStorage.getItem(KEEP_KEY);
        if (saved && keepMs(saved) !== undefined) keep = saved;
    } catch {}
    return { title: target.title, code: "", allowDownload: true, ...keepChoice(keep) };
}

export function ShareDialog({ target, sharing, onClose, onRefresh, onShared }: ShareDialogProps) {
    const request = useShareRequest();
    const [jobs, setJobs] = useState<Record<string, Job>>({});
    const [draft, setDraft] = useState<Draft | null>(null);
    const runs = useRef<Record<string, Run>>({});
    const openToken = useRef<string | null>(null);

    useEffect(() => {
        openToken.current = target?.token ?? null;
    }, [target]);

    const patch = (token: string, changes: Partial<Job>) =>
        setJobs((all) => (all[token] ? { ...all, [token]: { ...all[token], ...changes } } : all));

    const drop = (token: string) =>
        setJobs((all) => {
            const rest = { ...all };
            delete rest[token];
            return rest;
        });

    const fail = (token: string, error: string, codeTaken = false) => {
        onRefresh();
        if (openToken.current === token) {
            patch(token, { step: "failed", error, codeTaken });
        } else {
            drop(token);
            toast.error(error);
        }
    };

    const revoked = (token: string) => {
        drop(token);
        onClose();
    };

    const finish = async (clip: ShareTarget, share: ShareRow) => {
        const copied = await writeClipboard(watchUrl(share.path));
        onShared(clip);
        if (openToken.current === clip.token) {
            patch(clip.token, { step: "done", share, copied });
        } else {
            drop(clip.token);
            toast.success(copied ? "Shared. Link copied." : "Shared.");
        }
    };

    const start = async (clip: ShareTarget, values: ShareValues) => {
        const { token } = clip;
        const run: Run = { cancelling: false, cancelled: false };
        runs.current[token] = run;
        const keep = keepOf(values);
        try {
            localStorage.setItem(KEEP_KEY, keep);
        } catch {}
        setDraft(null);
        setJobs((all) => ({
            ...all,
            [token]: { step: "running", values, id: null, stage: "preparing", percent: 0, error: "", codeTaken: false, share: null, copied: false },
        }));

        let id: number;
        try {
            const data = await request<{ id: number }>(
                "/api/shares",
                jsonBody("POST", { token, title: values.title, code: values.code, keep, allowDownload: values.allowDownload }),
            );
            id = data.id;
        } catch (error) {
            if (isRevoked(error)) return revoked(token);
            const field = error instanceof ShareRequestError ? error.field : null;
            if ((field === "title" || field === "keep") && openToken.current === token) {
                setDraft({ token, values, errors: { [field]: errorText(error) } });
                drop(token);
                return;
            }
            return fail(token, errorText(error), field === "code");
        }
        patch(token, { id });
        onRefresh();

        let missed = 0;
        while (!run.cancelled) {
            await new Promise((resolve) => setTimeout(resolve, POLL_MS));
            if (run.cancelled) return;
            let progress: ShareProgress;
            try {
                progress = await request<ShareProgress>(`/api/shares/${id}`);
                missed = 0;
            } catch (error) {
                if (isRevoked(error)) return revoked(token);
                const gone = error instanceof ShareRequestError && error.status === 404;
                if (run.cancelling || (!gone && ++missed < MAX_MISSED_POLLS)) continue;
                return fail(token, errorText(error));
            }
            if (run.cancelled) return;
            if (progress.stage === "done" && progress.share) return finish(clip, progress.share);
            if (progress.stage === "failed") {
                if (run.cancelling) continue;
                return fail(token, progress.error ?? "Something went wrong", progress.codeTaken);
            }
            patch(token, { stage: progress.stage, percent: progress.percent });
        }
    };

    const cancel = async (token: string, id: number) => {
        const run = runs.current[token];
        run.cancelling = true;
        try {
            await request(`/api/shares/${id}?cancel`, { method: "DELETE" });
            run.cancelled = true;
            drop(token);
            onClose();
            onRefresh();
        } catch (error) {
            run.cancelling = false;
            if (!isRevoked(error)) toast.error(errorText(error));
        }
    };

    const close = () => {
        if (target && jobs[target.token] && jobs[target.token].step !== "running") drop(target.token);
        setDraft(null);
        onClose();
    };

    const retry = (token: string, job: Job) => {
        setDraft({ token, values: job.codeTaken ? { ...job.values, code: "" } : job.values, errors: {} });
        drop(token);
    };

    const job = target ? jobs[target.token] : undefined;
    const kept = target && draft?.token === target.token ? draft : null;

    return (
        <AlertDialog open={!!target} onOpenChange={(open) => !open && close()}>
            <AlertDialogContent closeButton={job?.step === "running" || job?.step === "done"}>
                {target && !job && (
                    <ShareForm
                        key={target.token}
                        target={target}
                        initial={kept?.values ?? initialValues(target, sharing.defaultKeep)}
                        serverErrors={kept?.errors ?? {}}
                        onSubmit={(values) => void start(target, values)}
                    />
                )}
                {target && job?.step === "running" && (
                    <ShareSteps job={job} onCancel={job.id === null ? null : () => void cancel(target.token, job.id as number)} />
                )}
                {target && job?.step === "failed" && (
                    <>
                        <AlertDialogHeader>
                            <AlertDialogTitle>Share failed</AlertDialogTitle>
                            <AlertDialogDescription className="wrap-anywhere">{job.error}</AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                            <AlertDialogCancel>Close</AlertDialogCancel>
                            <Button onClick={() => retry(target.token, job)}>Try again</Button>
                        </AlertDialogFooter>
                    </>
                )}
                {job?.step === "done" && job.share && <ShareDone share={job.share} copied={job.copied} />}
            </AlertDialogContent>
        </AlertDialog>
    );
}

interface ShareFormProps {
    target: ShareTarget;
    initial: ShareValues;
    serverErrors: FieldErrors;
    onSubmit: (values: ShareValues) => void;
}

function ShareForm({ target, initial, serverErrors, onSubmit }: ShareFormProps) {
    const request = useShareRequest();
    const [values, setValues] = useState(initial);
    const errors = fieldErrors(values, useCodeCheck(values.code), serverErrors);

    useEffect(() => {
        if (initial.code) return;
        let live = true;
        request<{ code: string }>("/api/shares/code")
            .then((data) => {
                if (live) setValues((current) => (current.code ? current : { ...current, code: data.code }));
            })
            .catch(() => {});
        return () => {
            live = false;
        };
    }, [initial.code, request]);

    return (
        <form
            className="contents"
            onSubmit={(e) => {
                e.preventDefault();
                if (canSubmit(values, errors)) onSubmit(values);
            }}
        >
            <AlertDialogHeader>
                <AlertDialogTitle>Share this clip</AlertDialogTitle>
                <AlertDialogDescription>{clipSummary(target)}</AlertDialogDescription>
            </AlertDialogHeader>
            <ShareFields values={values} onChange={(changes) => setValues((current) => ({ ...current, ...changes }))} errors={errors} />
            <AlertDialogFooter>
                <AlertDialogCancel type="button">Cancel</AlertDialogCancel>
                <Button type="submit" disabled={!canSubmit(values, errors)}>
                    <Share2 /> Share
                </Button>
            </AlertDialogFooter>
        </form>
    );
}

function Step({ state, label, note }: { state: "done" | "now" | "next"; label: string; note?: string }) {
    return (
        <li className={`flex items-start gap-3 text-sm ${state === "next" ? "text-muted-foreground" : ""}`}>
            {state === "done" ? (
                <Check className="mt-0.5 size-4 flex-none" />
            ) : state === "now" ? (
                <Loader2 className="mt-0.5 size-4 flex-none animate-spin" />
            ) : (
                <Circle className="mt-0.5 size-4 flex-none" />
            )}
            <span className="min-w-0 flex-1">
                <span className={state === "now" ? "font-heading" : ""}>{label}</span>
                {note && <span className="block text-muted-foreground tabular-nums">{note}</span>}
            </span>
        </li>
    );
}

function ShareSteps({ job, onCancel }: { job: Job; onCancel: (() => void) | null }) {
    const preparing = job.stage === "preparing";
    const sending = job.stage === "sending";
    return (
        <>
            <AlertDialogHeader>
                <AlertDialogTitle>Sharing</AlertDialogTitle>
                <AlertDialogDescription>You can close this. The clip shows up in Shared when it is done.</AlertDialogDescription>
            </AlertDialogHeader>
            <ul className="space-y-3">
                <Step state={preparing ? "now" : "done"} label="Preparing" />
                <Step
                    state={preparing ? "next" : "now"}
                    label="Sending to storage"
                    note={sending ? `${job.percent}%` : job.stage === "waiting" ? "Finishing the previous share first" : undefined}
                />
                <Step state="next" label="Done" />
            </ul>
            <div
                role="progressbar"
                aria-label="Sending to storage"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={sending ? job.percent : 0}
                className="h-2 overflow-hidden rounded-base bg-border"
            >
                <div className="h-full bg-main transition-[width] duration-200 ease-linear" style={{ width: `${sending ? job.percent : 0}%` }} />
            </div>
            {!sending && (
                <AlertDialogFooter>
                    <Button variant="outline" disabled={!onCancel} onClick={onCancel ?? undefined}>
                        <X /> Cancel
                    </Button>
                </AlertDialogFooter>
            )}
        </>
    );
}

function ShareDone({ share, copied }: { share: ShareRow; copied: boolean }) {
    const link = watchUrl(share.path);
    const lasts = share.expiresAt ? `Expires ${shortDate(share.expiresAt)}.` : "It stays until you delete it.";
    const copy = async () => {
        if (await writeClipboard(link)) toast.success("Link copied to clipboard");
        else toast.error("Your browser blocked copying. Copy the link yourself.");
    };
    return (
        <>
            <AlertDialogHeader>
                <AlertDialogTitle>Shared</AlertDialogTitle>
                <AlertDialogDescription>{copied ? `Link copied. ${lasts}` : lasts}</AlertDialogDescription>
            </AlertDialogHeader>
            <Input readOnly value={link} aria-label="Watch link" onFocus={(e) => e.target.select()} />
            <AlertDialogFooter>
                <Button variant="outline" onClick={copy}>
                    <Copy /> Copy link
                </Button>
                <Button asChild>
                    <a href={link} target="_blank" rel="noopener noreferrer">
                        <ExternalLink /> Open
                    </a>
                </Button>
            </AlertDialogFooter>
        </>
    );
}
