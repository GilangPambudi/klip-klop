import * as React from "react"

import { cn } from "@/lib/utils"

function Table({ className, ...props }: React.ComponentProps<"table">) {
  return (
    <div className="w-full [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:overflow-x-auto lg:rounded-base lg:border-2 lg:border-border lg:bg-secondary-background">
      <table
        data-slot="table"
        className={cn("w-full text-sm max-lg:block", className)}
        {...props}
      />
    </div>
  )
}

function TableHeader({ className, ...props }: React.ComponentProps<"thead">) {
  return (
    <thead
      data-slot="table-header"
      className={cn("border-b-2 border-border max-lg:hidden", className)}
      {...props}
    />
  )
}

function TableBody({ className, ...props }: React.ComponentProps<"tbody">) {
  return (
    <tbody
      data-slot="table-body"
      className={cn(
        "max-lg:flex max-lg:flex-col max-lg:gap-3 lg:[&>tr:last-child]:border-b-0",
        className,
      )}
      {...props}
    />
  )
}

function TableRow({
  className,
  onOpen,
  ...props
}: React.ComponentProps<"tr"> & { onOpen?: () => void }) {
  const closingMenu = React.useRef(false)
  const open = onOpen && {
    tabIndex: 0,
    onPointerDown: () => {
      closingMenu.current = !!document.querySelector("[role=menu][data-state=open]")
    },
    onClick: (e: React.MouseEvent<HTMLTableRowElement>) => {
      const target = e.target as Element
      if (closingMenu.current) return
      if (e.currentTarget.contains(target) && !target.closest("a, button")) onOpen()
    },
    onKeyDown: (e: React.KeyboardEvent<HTMLTableRowElement>) => {
      if (e.key === "Enter" && e.target === e.currentTarget) onOpen()
    },
  }

  return (
    <tr
      data-slot="table-row"
      {...open}
      className={cn(
        onOpen &&
          "cursor-pointer hover:bg-background focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring max-lg:hover:bg-background",
        "border-border transition-colors animate-in fade-in-0 duration-300 max-lg:flex max-lg:flex-col max-lg:gap-2 max-lg:rounded-base max-lg:border-2 max-lg:bg-secondary-background max-lg:p-3 lg:border-b-2",
        className,
      )}
      {...props}
    />
  )
}

function TableHead({ className, ...props }: React.ComponentProps<"th">) {
  return (
    <th
      data-slot="table-head"
      className={cn(
        "h-11 whitespace-nowrap px-2.5 xl:px-4 text-left align-middle font-heading",
        className,
      )}
      {...props}
    />
  )
}

function TableCell({
  className,
  label,
  children,
  ...props
}: React.ComponentProps<"td"> & { label?: string }) {
  return (
    <td
      data-slot="table-cell"
      className={cn(
        "align-middle max-lg:flex max-lg:items-start max-lg:justify-between max-lg:gap-4 lg:whitespace-nowrap lg:px-2.5 lg:py-3 xl:px-4",
        className,
      )}
      {...props}
    >
      {label && (
        <span className="flex-none text-muted-foreground lg:hidden">
          {label}
        </span>
      )}
      <div className={cn("min-w-0", label ? "max-lg:text-right" : "max-lg:w-full")}>
        {children}
      </div>
    </td>
  )
}

export { Table, TableHeader, TableBody, TableRow, TableHead, TableCell }
