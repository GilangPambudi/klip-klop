"use client"

import { X } from "lucide-react"
import { Dialog as DialogPrimitive } from "radix-ui"

import * as React from "react"

import { buttonVariants } from "@/components/ui/button"

import { cn } from "@/lib/utils"

const dialogSizes = {
  sm: "sm:max-w-[32rem]",
  md: "sm:max-w-[min(44rem,100%-2rem)]",
  lg: "sm:max-w-[min(76rem,100%-2rem)]",
}

function AlertDialog({
  open,
  children,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Root>) {
  const [shown, setShown] = React.useState(children)
  if (open && children !== shown) setShown(children)

  return (
    <DialogPrimitive.Root open={open} {...props}>
      {open ? children : shown}
    </DialogPrimitive.Root>
  )
}

function CloseButton({ className, ...props }: React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      className={cn(
        "flex size-10 flex-none items-center justify-center rounded-base text-muted-foreground transition-colors hover:bg-secondary-background hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring [&_svg]:size-5",
        className,
      )}
      {...props}
    >
      <X />
    </button>
  )
}

function AlertDialogContent({
  className,
  children,
  closeButton,
  size = "sm",
  onOpenAutoFocus,
  onCloseAutoFocus,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & {
  closeButton?: boolean
  size?: keyof typeof dialogSizes
}) {
  const openedFrom = React.useRef<Element | null>(null)

  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-overlay duration-200 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:duration-150 data-[state=closed]:fill-mode-forwards" />
      <DialogPrimitive.Content
        data-slot="alert-dialog-content"
        onOpenAutoFocus={(event) => {
          const active = document.activeElement
          const menuTrigger = active?.closest("[role=menu]")?.getAttribute("aria-labelledby")
          openedFrom.current = menuTrigger ? document.getElementById(menuTrigger) : active
          onOpenAutoFocus?.(event)
        }}
        onCloseAutoFocus={(event) => {
          const closed = !(event.target as Element).isConnected
          if (closed && openedFrom.current instanceof HTMLElement) openedFrom.current.focus()
          onCloseAutoFocus?.(event)
        }}
        className={cn(
          "fixed top-[50%] left-[50%] z-50 grid max-h-[90dvh] w-full max-w-[calc(100%-2rem)] translate-x-[-50%] translate-y-[-50%] gap-5 overflow-y-auto rounded-base border-2 border-border bg-background p-6 shadow-shadow outline-none",
          dialogSizes[size],
          "duration-250 ease-[cubic-bezier(0.16,1,0.3,1)] data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=open]:slide-in-from-bottom-4",
          "data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=closed]:slide-out-to-bottom-2 data-[state=closed]:duration-150 data-[state=closed]:fill-mode-forwards",
          closeButton && "[&_[data-slot=alert-dialog-header]]:pr-10",
          className,
        )}
        {...props}
      >
        {children}
        {closeButton && (
          <DialogPrimitive.Close asChild>
            <CloseButton aria-label="Close" className="absolute top-4 right-4" />
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  )
}

function AlertDialogHeader({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-dialog-header"
      className={cn("flex flex-col gap-1.5", className)}
      {...props}
    />
  )
}

function AlertDialogFooter({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-dialog-footer"
      className={cn(
        "flex flex-col-reverse gap-3 sm:flex-row sm:flex-wrap sm:justify-end",
        className,
      )}
      {...props}
    />
  )
}

function AlertDialogTitle({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="alert-dialog-title"
      className={cn("text-lg font-heading", className)}
      {...props}
    />
  )
}

function AlertDialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="alert-dialog-description"
      className={cn("text-sm font-base text-foreground", className)}
      {...props}
    />
  )
}

function AlertDialogAction({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Close>) {
  return (
    <DialogPrimitive.Close
      className={cn(buttonVariants(), className)}
      {...props}
    />
  )
}

function AlertDialogCancel({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Close>) {
  return (
    <DialogPrimitive.Close
      className={cn(buttonVariants({ variant: "outline" }), className)}
      {...props}
    />
  )
}

export {
  CloseButton,
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogAction,
  AlertDialogCancel,
}
