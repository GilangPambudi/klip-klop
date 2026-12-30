"use client"

import { Switch as SwitchPrimitive } from "radix-ui"

import * as React from "react"

import { cn } from "@/lib/utils"

function Switch({
  className,
  ...props
}: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "inline-flex h-6 w-11 flex-none cursor-pointer items-center rounded-base border-2 border-border bg-secondary-background p-0.5 transition-colors ring-offset-background focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:border-main data-[state=checked]:bg-main",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb className="block size-4 rounded-base bg-muted-foreground transition-transform duration-150 data-[state=checked]:translate-x-5 data-[state=checked]:bg-main-foreground" />
    </SwitchPrimitive.Root>
  )
}

export { Switch }
