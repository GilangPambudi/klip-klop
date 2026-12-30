import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

export const fieldLabel = "text-muted-foreground text-sm";

export function Section({ title, hint, action, children }: { title: ReactNode; hint?: string; action?: ReactNode; children: ReactNode }) {
    return (
        <section className="flex flex-col gap-3 rounded-base border-2 border-border bg-secondary-background p-3">
            <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between gap-3">
                    <h4 className="font-heading">{title}</h4>
                    {action}
                </div>
                {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
            </div>
            {children}
        </section>
    );
}

export interface SaveState {
    dirty: boolean;
    saving: boolean;
    onSave: () => void;
}

export function SaveRow({ save, children }: { save: SaveState; children?: ReactNode }) {
    return (
        <div className="flex flex-wrap items-center justify-end gap-2">
            {save.dirty && <span className="text-sm text-muted-foreground animate-in fade-in-0 max-sm:w-full sm:mr-1">Not saved yet</span>}
            {children}
            <Button size="sm" className="max-sm:flex-1" disabled={!save.dirty || save.saving} onClick={save.onSave}>
                {save.saving ? "Saving..." : "Save"}
            </Button>
        </div>
    );
}

export function Facts({ facts }: { facts: [label: string, value: ReactNode][] }) {
    return (
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 gap-y-1 text-sm">
            {facts.map(([label, value]) => (
                <div key={label} className="contents">
                    <dt className="text-muted-foreground">{label}</dt>
                    <dd className="wrap-anywhere">{value}</dd>
                </div>
            ))}
        </dl>
    );
}
