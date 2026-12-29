"use client"

import { Tabs as TabsPrimitive } from "radix-ui"

import * as React from "react"

import { cn } from "@/lib/utils"

function Tabs({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Root>) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      className={cn("relative w-full", className)}
      {...props}
    />
  )
}

function TabsList({
  className,
  children,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.List>) {
  const listRef = React.useRef<HTMLDivElement>(null)
  const [slot, setSlot] = React.useState<React.CSSProperties | null>(null)

  React.useEffect(() => {
    const list = listRef.current
    if (!list) return
    const measure = () => {
      const active = list.querySelector<HTMLElement>("[data-state=active]")
      if (!active) return
      setSlot({
        width: active.offsetWidth,
        height: active.offsetHeight,
        transform: `translate(${active.offsetLeft}px, ${active.offsetTop}px)`,
      })
    }
    const resized = new ResizeObserver(measure)
    resized.observe(list)
    const switched = new MutationObserver(measure)
    switched.observe(list, { subtree: true, attributeFilter: ["data-state"] })
    return () => {
      resized.disconnect()
      switched.disconnect()
    }
  }, [])

  return (
    <TabsPrimitive.List
      ref={listRef}
      data-slot="tabs-list"
      data-measured={slot ? "" : undefined}
      className={cn(
        "group/tabs relative inline-flex h-12 items-stretch justify-center rounded-base border-2 border-border bg-background p-1 text-foreground",
        className,
      )}
      {...props}
    >
      {slot && (
        <span
          aria-hidden="true"
          style={slot}
          className="absolute top-0 left-0 rounded-base border-2 border-border bg-main transition-[transform,width,height] duration-300 ease-out"
        />
      )}
      {children}
    </TabsPrimitive.List>
  )
}

function TabsTrigger({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        "relative z-10 inline-flex items-center justify-center whitespace-nowrap rounded-base border-2 border-transparent px-2 py-1 gap-1.5 text-sm font-heading ring-offset-background transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 data-[state=active]:bg-main data-[state=active]:text-main-foreground group-data-[measured]/tabs:data-[state=active]:bg-transparent",
        className,
      )}
      {...props}
    />
  )
}

function TabsContent({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content
      data-slot="tabs-content"
      className={cn(
        "mt-2 ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        // The leaving panel fades out on top of the new one (top-14 = h-12 list + mt-2) instead of pushing it down.
        "data-[state=inactive]:pointer-events-none data-[state=inactive]:absolute data-[state=inactive]:inset-x-0 data-[state=inactive]:top-14 data-[state=inactive]:animate-out data-[state=inactive]:fade-out-0 data-[state=inactive]:duration-150",
        className,
      )}
      {...props}
    />
  )
}

export { Tabs, TabsList, TabsTrigger, TabsContent }
