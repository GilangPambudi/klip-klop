import { useEffect, useRef, useState, type ReactNode } from "react";
import {
    AlertDialog,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    CloseButton,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";

interface DetailDialogProps {
    title: string;
    description: string;
    groups: [label: string, value: ReactNode][][];
    onClose: () => void;
    children?: ReactNode;
    side?: ReactNode;
    sideOpen?: boolean;
    onSideClose?: () => void;
}

export function DetailDialog({ title, description, groups, onClose, children, side, sideOpen = false, onSideClose }: DetailDialogProps) {
    const [open, setOpen] = useState(true);
    const [sideSeen, setSideSeen] = useState(sideOpen);
    if (sideOpen && !sideSeen) setSideSeen(true);
    const footer = useRef<HTMLDivElement>(null);
    const shownGroups = groups.filter((rows) => rows.length > 0);

    useEffect(() => {
        if (sideSeen && !sideOpen) footer.current?.querySelector("button")?.focus();
    }, [sideSeen, sideOpen]);

    return (
        <AlertDialog open={open} onOpenChange={() => (sideOpen ? onSideClose?.() : setOpen(false))}>
            <AlertDialogContent
                size={sideOpen ? "lg" : "md"}
                className="gap-0 transition-[max-width]"
                onCloseAutoFocus={(event) => !(event.target as Element).isConnected && onClose()}
            >
                <div className="flex min-w-0 flex-col lg:flex-row">
                    <div
                        className={cn(
                            "relative flex min-w-0 flex-none flex-col gap-5 transition-[width] duration-250 ease-[cubic-bezier(0.16,1,0.3,1)]",
                            sideOpen ? "lg:w-[29rem]" : "lg:w-[40.75rem]",
                        )}
                    >
                        <AlertDialogHeader className="pr-10">
                            <AlertDialogTitle className="wrap-anywhere">{title}</AlertDialogTitle>
                            <AlertDialogDescription className="text-muted-foreground wrap-anywhere">{description}</AlertDialogDescription>
                        </AlertDialogHeader>
                        {shownGroups.length > 0 && (
                            <div className="divide-y-2 divide-border rounded-base border-2 border-border bg-secondary-background text-sm">
                                {shownGroups.map((rows) => (
                                    <dl key={rows[0][0]} className="flex flex-col gap-2.5 p-4">
                                        {rows.map(([label, value]) => (
                                            <div key={label} className="grid gap-x-4 sm:grid-cols-[6.5rem_minmax(0,1fr)]">
                                                <dt className="text-muted-foreground">{label}</dt>
                                                <dd className="whitespace-pre-line wrap-anywhere">{value}</dd>
                                            </div>
                                        ))}
                                    </dl>
                                ))}
                            </div>
                        )}
                        {children && <AlertDialogFooter ref={footer} className={cn(sideOpen && "max-lg:hidden lg:invisible")}>{children}</AlertDialogFooter>}
                        <CloseButton aria-label="Close" className={cn("absolute -top-2 -right-2", sideOpen && "lg:hidden")} onClick={() => setOpen(false)} />
                    </div>

                    {side && (
                        <div
                            inert={!sideOpen}
                            className={cn(
                                "grid min-w-0 flex-1 transition-[grid-template-rows,opacity] duration-250 ease-[cubic-bezier(0.16,1,0.3,1)]",
                                sideOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr] opacity-0",
                            )}
                        >
                            <div className="min-h-0 min-w-0 overflow-hidden">
                                <div className="mt-6 border-t-2 border-border pt-6 lg:mt-0 lg:ml-6 lg:h-[min(34rem,78dvh)] lg:min-w-96 lg:border-t-0 lg:border-l-2 lg:pt-0 lg:pl-6">
                                    {sideSeen && side}
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </AlertDialogContent>
        </AlertDialog>
    );
}
