import type { ReactNode } from "react";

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
