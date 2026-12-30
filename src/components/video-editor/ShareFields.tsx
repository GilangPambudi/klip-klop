"use client";

import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { shortDate, useShareRequest } from "@/components/video-editor/share-client";
import { CODE_MAX, KEEP_PRESETS, keepMs, MESSAGES, TITLE_MAX, validCode } from "@/lib/share-rules";

export interface ShareValues {
    title: string;
    code: string;
    choice: string;
    num: string;
    unit: "h" | "d";
    allowDownload: boolean;
}

export type FieldErrors = Partial<Record<"title" | "code" | "keep", string>>;

const KEEP_LABELS: Record<(typeof KEEP_PRESETS)[number], string> = {
    "1d": "1 day",
    "7d": "7 days",
    "30d": "30 days",
    forever: "Forever",
};

export function keepChoice(keep: string): Pick<ShareValues, "choice" | "num" | "unit"> {
    if ((KEEP_PRESETS as readonly string[]).includes(keep)) return { choice: keep, num: "12", unit: "h" };
    return { choice: "custom", num: keep.slice(0, -1), unit: keep.endsWith("d") ? "d" : "h" };
}

export function keepOf({ choice, num, unit }: ShareValues) {
    return choice === "custom" ? `${Number(num)}${unit}` : choice;
}

export function useCodeCheck(code: string, except?: number) {
    const request = useShareRequest();
    const [checked, setChecked] = useState<{ code: string; error: string | null }>({ code: "", error: null });

    useEffect(() => {
        if (!code) return;
        let live = true;
        const timer = setTimeout(async () => {
            if (!validCode(code)) {
                setChecked({ code, error: MESSAGES.codeInvalid });
                return;
            }
            try {
                const query = `code=${encodeURIComponent(code)}${except ? `&except=${except}` : ""}`;
                const data = await request<{ available: boolean; reason: string | null }>(`/api/shares/code?${query}`);
                if (live) setChecked({ code, error: data.available ? null : data.reason });
            } catch {}
        }, 300);
        return () => {
            live = false;
            clearTimeout(timer);
        };
    }, [code, except, request]);

    return checked.code === code ? checked.error : null;
}

export function fieldErrors(values: ShareValues, codeError: string | null, server: FieldErrors): FieldErrors {
    return {
        title: values.title.trim() ? server.title : MESSAGES.titleMissing,
        code: codeError ?? server.code,
        keep: values.choice !== "current" && keepMs(keepOf(values)) === undefined ? MESSAGES.keepInvalid : server.keep,
    };
}

export function canSubmit(values: ShareValues, errors: FieldErrors) {
    return validCode(values.code) && !errors.title && !errors.code && !errors.keep;
}

function expiryText(values: ShareValues) {
    const ms = keepMs(keepOf(values));
    if (ms === undefined) return null;
    return ms === null ? "Stays until you delete it." : `Expires ${shortDate(Date.now() + ms)}.`;
}

function FieldError({ message }: { message?: string }) {
    if (!message) return null;
    return (
        <p role="alert" className="text-sm text-destructive animate-in fade-in-0">
            {message}
        </p>
    );
}

interface ShareFieldsProps {
    values: ShareValues;
    onChange: (changes: Partial<ShareValues>) => void;
    errors: FieldErrors;
    current?: string | null;
    currentCode?: string;
}

export function ShareFields({ values, onChange, errors, current, currentCode }: ShareFieldsProps) {
    const request = useShareRequest();
    const hasCurrent = current !== undefined;

    const newCode = async () => {
        try {
            const data = await request<{ code: string }>("/api/shares/code");
            onChange({ code: data.code });
        } catch {}
    };

    const segment = (choice: string, label: React.ReactNode, className = "") => (
        <Button
            key={choice}
            type="button"
            variant="outline"
            size="sm"
            aria-pressed={values.choice === choice}
            className={`min-w-0 px-1 aria-pressed:border-main aria-pressed:bg-main aria-pressed:text-main-foreground ${className}`}
            onClick={() => onChange({ choice })}
        >
            {label}
        </Button>
    );

    return (
        <div className="flex min-w-0 flex-col gap-4">
            <div className="space-y-2">
                <Label htmlFor="share-title" className="text-muted-foreground">Title</Label>
                <Input
                    id="share-title"
                    value={values.title}
                    maxLength={TITLE_MAX}
                    aria-invalid={!!errors.title}
                    onChange={(e) => onChange({ title: e.target.value })}
                />
                <FieldError message={errors.title} />
            </div>

            <div className="space-y-2">
                <Label htmlFor="share-code" className="text-muted-foreground">Link</Label>
                <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
                    <span className="w-full truncate text-sm text-muted-foreground sm:w-auto sm:max-w-[55%] sm:flex-none">
                        {window.location.host}/v/
                    </span>
                    <Input
                        id="share-code"
                        className="min-w-0 flex-1"
                        value={values.code}
                        maxLength={CODE_MAX}
                        autoCapitalize="none"
                        autoComplete="off"
                        spellCheck={false}
                        aria-invalid={!!errors.code}
                        onChange={(e) => onChange({ code: e.target.value.toLowerCase() })}
                    />
                    <Button type="button" variant="outline" size="icon" className="flex-none" aria-label="New random link" title="New random link" onClick={newCode}>
                        <RefreshCw />
                    </Button>
                </div>
                {errors.code ? (
                    <FieldError message={errors.code} />
                ) : (
                    currentCode !== undefined && values.code !== currentCode && (
                        <p className="text-sm text-muted-foreground animate-in fade-in-0">The old link keeps working.</p>
                    )
                )}
            </div>

            <div className="space-y-2">
                <p className="text-sm font-heading text-muted-foreground">Keep for</p>
                <div role="group" aria-label="Keep for" className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                    {hasCurrent && segment(
                        "current",
                        <>
                            Keep current
                            <span className="truncate opacity-70">{current ? `Expires ${shortDate(current)}` : "Forever"}</span>
                        </>,
                        "col-span-full",
                    )}
                    {KEEP_PRESETS.map((keep) => segment(keep, KEEP_LABELS[keep]))}
                    {segment("custom", "Custom")}
                </div>
                {values.choice === "custom" && (
                    <div className="flex gap-2 animate-in fade-in-0 slide-in-from-top-1">
                        <Input
                            className="w-24 text-center"
                            inputMode="numeric"
                            aria-label="How long"
                            aria-invalid={!!errors.keep}
                            value={values.num}
                            onChange={(e) => onChange({ num: e.target.value.replace(/\D/g, "").slice(0, 5) })}
                        />
                        <Select value={values.unit} onValueChange={(unit) => onChange({ unit: unit as ShareValues["unit"] })}>
                            <SelectTrigger className="min-w-0 flex-1" aria-label="Unit">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="h">hours</SelectItem>
                                <SelectItem value="d">days</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                )}
                {errors.keep ? (
                    <FieldError message={errors.keep} />
                ) : (
                    values.choice !== "current" && <p className="text-sm text-muted-foreground">{expiryText(values)}</p>
                )}
            </div>

            <label className="flex cursor-pointer items-center justify-between gap-3 text-sm">
                Allow download
                <Switch checked={values.allowDownload} onCheckedChange={(allowDownload) => onChange({ allowDownload })} />
            </label>
        </div>
    );
}
