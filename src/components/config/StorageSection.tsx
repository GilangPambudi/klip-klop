"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { fieldLabel, Section } from "@/components/config/Section";
import { send } from "@/components/config/send";
import type { Settings } from "@/lib/db/settings";
import { numberField } from "@/lib/setting-fields";
import type { StorageState } from "@/lib/share-types";

const LIFETIMES = [
    { value: "1d", label: "1 day" },
    { value: "7d", label: "7 days" },
    { value: "30d", label: "30 days" },
    { value: "forever", label: "Forever" },
];

function lifetimeLabel(value: string) {
    const match = /^(\d+)([hd])$/.exec(value);
    if (!match) return value;
    const unit = match[2] === "d" ? "day" : "hour";
    return `${match[1]} ${unit}${match[1] === "1" ? "" : "s"}`;
}

const gigabytes = (bytes: number) => Number((bytes / 1e9).toFixed(1));

interface StorageSectionProps {
    settings: Settings;
    set: (name: keyof Settings) => (value: string) => void;
}

export function StorageSection({ settings, set }: StorageSectionProps) {
    const [showToken, setShowToken] = useState(false);
    const [testing, setTesting] = useState(false);
    const [result, setResult] = useState<{ ok: boolean; text: string; url: string; token: string } | null>(null);

    const { storage_url: url, storage_token: token } = settings;
    const lifetime = settings.share_default_lifetime || "7d";
    const lifetimes = LIFETIMES.some((l) => l.value === lifetime)
        ? LIFETIMES
        : [...LIFETIMES, { value: lifetime, label: lifetimeLabel(lifetime) }];
    const shown = result && result.url === url && result.token === token ? result : null;
    const uploadLimit = numberField("upload_max_mb");

    const test = async () => {
        setTesting(true);
        setResult(null);
        try {
            const state = await send<StorageState>("/api/admin/storage", "POST", { url, token });
            const text = state.error ?? `Connected. ${gigabytes(state.used)} GB of ${gigabytes(state.limit)} GB used, ${state.count} ${state.count === 1 ? "file" : "files"}.`;
            setResult({ ok: !state.error, text, url, token });
        } catch (err) {
            setResult({ ok: false, text: err instanceof Error ? err.message : String(err), url, token });
        } finally {
            setTesting(false);
        }
    };

    return (
        <Section title="Storage" hint="Where shared clips are kept: a phone running Protol, reached over your tailnet. Leave the address empty to turn sharing off.">
            <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                    <Label htmlFor="storage-url" className={fieldLabel}>Storage address</Label>
                    <Input id="storage-url" autoComplete="off" spellCheck={false} placeholder="http://100.x.y.z:8889" value={url} onChange={(e) => set("storage_url")(e.target.value)} />
                </div>
                <div className="flex flex-col gap-1.5">
                    <Label htmlFor="storage-token" className={fieldLabel}>Token</Label>
                    <div className="flex gap-2">
                        <Input
                            id="storage-token"
                            type={showToken ? "text" : "password"}
                            autoComplete="off"
                            placeholder="From Protol, Storage, Access token"
                            value={token}
                            onChange={(e) => set("storage_token")(e.target.value)}
                        />
                        <Button variant="outline" size="icon" className="flex-none" onClick={() => setShowToken((v) => !v)} aria-label={showToken ? "Hide" : "Show"}>
                            {showToken ? <EyeOff /> : <Eye />}
                        </Button>
                    </div>
                </div>
                <div className="flex flex-col gap-1.5">
                    <Label htmlFor={uploadLimit.name} className={fieldLabel}>{uploadLimit.label}</Label>
                    <Input id={uploadLimit.name} inputMode="numeric" value={settings.upload_max_mb} onChange={(e) => set("upload_max_mb")(e.target.value)} />
                </div>
                <div className="flex flex-col gap-1.5">
                    <Label className={fieldLabel}>Default lifetime</Label>
                    <Select value={lifetime} onValueChange={set("share_default_lifetime")}>
                        <SelectTrigger className="w-full" aria-label="Default lifetime"><SelectValue /></SelectTrigger>
                        <SelectContent>
                            {lifetimes.map((l) => (
                                <SelectItem key={l.value} value={l.value}>{l.label}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
            </div>
            <div className="flex flex-col gap-2">
                <Button variant="secondary" size="sm" className="self-start max-sm:w-full" disabled={testing} onClick={() => void test()}>
                    {testing ? "Testing..." : "Test"}
                </Button>
                <p role="status" className={shown?.ok === false ? "text-sm text-destructive empty:hidden" : "text-sm empty:hidden"}>
                    {shown?.text}
                </p>
            </div>
        </Section>
    );
}
