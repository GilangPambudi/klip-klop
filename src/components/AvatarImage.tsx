"use client";

import { useState } from "react";
import { User } from "lucide-react";

/** Remote profile picture; a person icon when there is none or its link is dead. */
export function AvatarImage({ src }: { src: string | null }) {
    const [failed, setFailed] = useState<string | null>(null);

    if (!src || failed === src) return <User className="size-1/2" aria-hidden="true" />;
    return (
        // Tiny remote avatar: not worth routing through the image optimizer.
        // eslint-disable-next-line @next/next/no-img-element
        <img
            // The server-rendered image can fail before React attaches onError.
            ref={(img) => {
                if (img?.complete && img.naturalWidth === 0) setFailed(src);
            }}
            src={src}
            alt=""
            referrerPolicy="no-referrer"
            className="size-full object-cover"
            onError={() => setFailed(src)}
        />
    );
}
