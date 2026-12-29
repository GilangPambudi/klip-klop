"use client";

import {
    AlertDialog,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export interface Failure {
    title: string;
    message: string;
}

interface ErrorDialogProps {
    failure: Failure | null;
    onClose: () => void;
}

export function ErrorDialog({ failure, onClose }: ErrorDialogProps) {
    return (
        <AlertDialog open={!!failure} onOpenChange={(open) => !open && onClose()}>
            <AlertDialogContent closeButton>
                <AlertDialogHeader>
                    <AlertDialogTitle>{failure?.title}</AlertDialogTitle>
                    <AlertDialogDescription className="wrap-anywhere">
                        {failure?.message}
                    </AlertDialogDescription>
                </AlertDialogHeader>
            </AlertDialogContent>
        </AlertDialog>
    );
}
