import { ChevronLeft, ChevronRight } from "lucide-react"

import { Button } from "@/components/ui/button"

interface PagerProps {
  page: number
  pages: number
  total: number
  disabled?: boolean
  onPage: (page: number) => void
}

export function Pager({ page, pages, total, disabled, onPage }: PagerProps) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex flex-wrap gap-x-5 text-sm text-muted-foreground">
        <span>Page {page + 1} of {pages}</span>
        <span>{total} total</span>
      </div>
      <div className="flex gap-2">
        <Button variant="outline" size="icon" className="size-9" disabled={disabled || page === 0} onClick={() => onPage(page - 1)} aria-label="Previous page">
          <ChevronLeft />
        </Button>
        <Button variant="outline" size="icon" className="size-9" disabled={disabled || page >= pages - 1} onClick={() => onPage(page + 1)} aria-label="Next page">
          <ChevronRight />
        </Button>
      </div>
    </div>
  )
}
