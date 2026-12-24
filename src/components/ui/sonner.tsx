"use client"

import * as React from "react"
import { useTheme } from "next-themes"
import { Toaster as Sonner, type ToasterProps } from "sonner"

const Toaster = ({ ...props }: ToasterProps) => {
  const { resolvedTheme } = useTheme()
  const theme: ToasterProps["theme"] = resolvedTheme?.endsWith("dark")
    ? "dark"
    : resolvedTheme?.endsWith("light")
      ? "light"
      : "system"

  return (
    <Sonner
      theme={theme}
      style={
        {
          fontFamily: "inherit",
          overflowWrap: "anywhere",
          "--gray11": "var(--foreground)",
        } as React.CSSProperties
      }
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            "bg-secondary-background text-foreground border-border border-2 font-base shadow-shadow rounded-base text-[13px] flex items-center gap-2.5 p-4 w-full [&:has(button)]:justify-between [&[data-expanded=false][data-front=false]>*]:opacity-0 data-[type=error]:bg-main data-[type=error]:text-main-foreground data-[type=error]:[&_[data-description]]:text-main-foreground",
          content: "flex flex-col gap-0.5 min-w-0 flex-1",
          title: "font-heading leading-snug",
          description: "font-base text-muted-foreground",
          icon: "flex size-4 relative items-center justify-center shrink-0",
          actionButton:
            "font-base border-2 text-xs h-7 px-2.5 bg-main text-main-foreground border-border rounded-base shrink-0 cursor-pointer inline-flex items-center justify-center whitespace-nowrap",
          cancelButton:
            "font-base border-2 text-xs h-7 px-2.5 bg-background text-foreground border-border rounded-base shrink-0 cursor-pointer inline-flex items-center justify-center whitespace-nowrap",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
