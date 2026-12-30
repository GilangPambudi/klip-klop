import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { authEnabled, currentAccount, providerIds } from "@/auth";
import { Logo } from "@/components/Logo";
import { MaintenancePage } from "@/components/MaintenancePage";
import { WatchClip } from "@/components/watch/WatchClip";
import { db } from "@/lib/db";
import { getConfig } from "@/lib/db/config";
import { users } from "@/lib/db/schema";
import { liveShare } from "@/lib/db/shares";
import { DEFAULT_MAINTENANCE_MESSAGE } from "@/lib/gate";

export const dynamic = "force-dynamic";

interface Props {
    params: Promise<{ code: string }>;
}

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const THUMB_MAX_WIDTH = 1280;

const findShare = cache(async (code: string) => {
    try {
        return await liveShare(code.toLowerCase());
    } catch {
        return null;
    }
});

async function findOwner(id: string) {
    try {
        const [owner] = await db().select({ name: users.name, image: users.image }).from(users).where(eq(users.id, id));
        return owner?.name ? { name: owner.name, image: owner.image } : null;
    } catch {
        return null;
    }
}

function videoSize(share: { width: number; height: number }) {
    return share.width > 0 && share.height > 0
        ? { width: share.width, height: share.height }
        : { width: 1280, height: 720 };
}

const formatDay = (date: Date) =>
    date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "Asia/Jakarta" });

function timeLeft(expiresAt: Date | null) {
    if (!expiresAt) return "Forever";
    const ms = expiresAt.getTime() - Date.now();
    return ms >= DAY_MS ? `${Math.floor(ms / DAY_MS)}d left` : `${Math.max(1, Math.floor(ms / HOUR_MS))}h left`;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const share = await findShare((await params).code);
    if (!share) notFound();

    const site = process.env.AUTH_URL ?? "http://localhost:4200";
    const page = new URL(`/v/${share.code}`, site).href;
    const video = new URL(`/v/${share.code}/video.mp4`, site).href;
    const thumb = new URL(`/v/${share.code}/thumb.jpg`, site).href;
    const size = videoSize(share);
    const thumbWidth = Math.min(THUMB_MAX_WIDTH, size.width);
    const thumbSize = {
        width: thumbWidth,
        height: Math.round((thumbWidth * size.height) / size.width / 2) * 2,
    };
    const image = { url: thumb, type: "image/jpeg", ...thumbSize, alt: share.title };

    return {
        title: share.title,
        description: null,
        robots: { index: false, follow: false },
        openGraph: {
            type: "video.other",
            siteName: "Klip-Klop",
            title: share.title,
            url: page,
            videos: [{ url: video, secureUrl: video, type: "video/mp4", ...size }],
            images: [image],
        },
        twitter: {
            card: "player",
            title: share.title,
            images: [image],
            players: [{ playerUrl: page, streamUrl: video, ...size }],
        },
    };
}

export default async function WatchPage({ params }: Props) {
    const { code } = await params;
    const share = await findShare(code);
    if (!share) notFound();
    if (share.code !== code.toLowerCase()) redirect(`/v/${share.code}`);

    const config = await getConfig();
    if (authEnabled && config.maintenance) {
        const account = await currentAccount();
        if (!account?.admin) {
            return (
                <MaintenancePage
                    message={config.maintenanceMessage || DEFAULT_MAINTENANCE_MESSAGE}
                    provider={account ? null : (providerIds[0] ?? null)}
                />
            );
        }
    }

    const owner = await findOwner(share.userId);

    return (
        <main className="min-h-screen bg-background px-3 pt-3 pb-10 lg:px-6 lg:pt-4 animate-in fade-in-0 duration-300">
            <div className="mx-auto flex w-full max-w-[960px] flex-col gap-3 lg:gap-4">
                <Link
                    href="/"
                    className="flex h-10 items-center gap-2 self-start rounded-base ring-offset-background focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                    <Logo />
                    <span className="font-heading text-base lg:text-lg">Klip-Klop</span>
                </Link>
                <WatchClip
                    code={share.code}
                    title={share.title}
                    {...videoSize(share)}
                    durationMs={share.durationMs}
                    missing={share.status === "missing"}
                    allowDownload={share.allowDownload}
                    views={share.views}
                    created={formatDay(share.createdAt)}
                    timeLeft={timeLeft(share.expiresAt)}
                    owner={owner}
                />
            </div>
        </main>
    );
}
