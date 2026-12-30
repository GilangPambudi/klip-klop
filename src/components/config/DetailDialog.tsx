import { createContext, isValidElement, useContext, useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { MoreHorizontal } from "lucide-react";
import {
    AlertDialog,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    CloseButton,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

const CloseThen = createContext<(next: () => void) => void>((next) => next());

export function CloseFirstButton({ then, ...props }: Omit<ComponentProps<typeof Button>, "onClick"> & { then: () => void }) {
    const closeThen = useContext(CloseThen);
    return <Button {...props} onClick={() => closeThen(then)} />;
}

export function CloseFirstItem({ then, ...props }: Omit<ComponentProps<typeof DropdownMenuItem>, "onSelect"> & { then: () => void }) {
    const closeThen = useContext(CloseThen);
    return <DropdownMenuItem {...props} onSelect={() => closeThen(then)} />;
}

interface DetailDialogProps {
    title: string;
    description: string;
    groups: [label: string, value: ReactNode][][];
    onClose: () => void;
    menu?: ReactNode;
    children?: ReactNode;
    side?: ReactNode;
    sideOpen?: boolean;
    onSideClose?: () => void;
}

export function DetailDialog({ title, description, groups, onClose, menu, children, side, sideOpen = false, onSideClose }: DetailDialogProps) {
    const [open, setOpen] = useState(true);
    const [sideSeen, setSideSeen] = useState(sideOpen);
    if (sideOpen && !sideSeen) setSideSeen(true);
    const footer = useRef<HTMLDivElement>(null);
    const afterClose = useRef<() => void>(null);
    const shownGroups = groups.filter((rows) => rows.length > 0);
    const mainAction = () => footer.current?.lastElementChild as HTMLElement | null | undefined;
    const closeThen = (next: () => void) => {
        afterClose.current = next;
        setOpen(false);
    };

    useEffect(() => {
        if (sideSeen && !sideOpen) mainAction()?.focus();
    }, [sideSeen, sideOpen]);

    return (
        <AlertDialog open={open} onOpenChange={() => (sideOpen ? onSideClose?.() : setOpen(false))}>
            <AlertDialogContent
                size={sideOpen ? "lg" : "md"}
                className="gap-0 transition-[max-width]"
                onOpenAutoFocus={(event) => {
                    const main = mainAction();
                    if (sideOpen || !main) return;
                    event.preventDefault();
                    main.focus();
                }}
                onCloseAutoFocus={(event) => {
                    if ((event.target as Element).isConnected) return;
                    afterClose.current?.();
                    onClose();
                }}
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
                                            <div
                                                key={label}
                                                className={cn(
                                                    "grid gap-x-4 sm:grid-cols-[6.5rem_minmax(0,1fr)]",
                                                    isValidElement(value) && value.type === Switch && "grid-cols-[6.5rem_minmax(0,1fr)] items-center",
                                                )}
                                            >
                                                <dt className="text-muted-foreground">{label}</dt>
                                                <dd className="whitespace-pre-line wrap-anywhere">{value}</dd>
                                            </div>
                                        ))}
                                    </dl>
                                ))}
                            </div>
                        )}
                        {(menu || children) && (
                            <CloseThen value={closeThen}>
                                <AlertDialogFooter
                                    ref={footer}
                                    inert={sideOpen}
                                    className={cn(
                                        "flex-row flex-nowrap justify-end gap-2 [&>:not([data-menu])]:min-w-0 [&>:not([data-menu])]:flex-1 max-sm:[&>:not([data-menu])]:px-2 sm:[&>:not([data-menu])]:max-w-40",
                                        sideOpen && "max-lg:hidden lg:opacity-0",
                                    )}
                                >
                                    {menu && (
                                        <DropdownMenu modal={false}>
                                            <DropdownMenuTrigger asChild>
                                                <Button data-menu variant="outline" size="icon" className="flex-none" aria-label="More actions">
                                                    <MoreHorizontal />
                                                </Button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent align="start">{menu}</DropdownMenuContent>
                                        </DropdownMenu>
                                    )}
                                    {children}
                                </AlertDialogFooter>
                            </CloseThen>
                        )}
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
