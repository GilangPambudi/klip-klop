import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = {
    title: "This clip has ended",
    description: null,
    robots: { index: false, follow: false },
};

export default function ClipNotFound() {
    return (
        <main className="flex min-h-screen flex-col items-center justify-center gap-3 bg-background px-3 py-10 text-center animate-in fade-in-0 duration-300">
            <h1 className="text-xl font-heading">This clip has ended</h1>
            <p className="text-muted-foreground">The link is no longer available.</p>
            <Link href="/" className={buttonVariants({ variant: "outline" })}>
                Go to Klip-Klop
            </Link>
        </main>
    );
}
