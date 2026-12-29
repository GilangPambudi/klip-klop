"use client";

import { useState, type ReactNode } from "react";
import {
    columnVisibilityFeature,
    createSortedRowModel,
    rowSortingFeature,
    sortFn_basic,
    sortFn_text,
    tableFeatures,
    useTable,
    type ColumnDef,
    type RowData,
    type SortingState,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown, Columns3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Pager } from "@/components/ui/pager";
import {
    DropdownMenu,
    DropdownMenuCheckboxItem,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const features = tableFeatures({
    rowSortingFeature,
    columnVisibilityFeature,
    sortedRowModel: createSortedRowModel(),
    sortFns: { basic: sortFn_basic, text: sortFn_text },
});

export type DataColumn<T extends RowData> = ColumnDef<typeof features, T>;

const PAGE_SIZE = 20;

interface DataTableProps<T extends RowData> {
    columns: DataColumn<T>[];
    data: T[];
    rowId: (row: T) => string;
    initialSort: SortingState;
    filterKey?: string;
    empty: string;
    onOpen: (row: T) => void;
    hidden?: string[];
    columnPicker?: boolean;
    children?: ReactNode;
}

export function DataTable<T extends RowData>({
    columns,
    data,
    rowId,
    initialSort,
    filterKey = "",
    empty,
    onOpen,
    hidden = [],
    columnPicker,
    children,
}: DataTableProps<T>) {
    const [page, setPage] = useState(0);
    const [seenFilter, setSeenFilter] = useState(filterKey);
    if (seenFilter !== filterKey) {
        setSeenFilter(filterKey);
        setPage(0);
    }

    const table = useTable({
        features,
        columns,
        data,
        getRowId: rowId,
        enableMultiSort: false,
        enableSortingRemoval: false,
        initialState: { sorting: initialSort, columnVisibility: Object.fromEntries(hidden.map((id) => [id, false])) },
    });

    const title = (header: unknown) => (typeof header === "string" ? header : "");
    const sort = table.state.sorting[0];
    const sortable = table.getAllLeafColumns().filter((column) => column.getCanSort());
    const hideable = table.getAllLeafColumns().filter((column) => column.getCanHide());
    const rows = table.getRowModel().rows;
    const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
    const current = Math.min(page, pages - 1);
    const shown = rows.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE);

    return (
        <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
                {children}
                {sort && (
                    <div className="flex flex-1 gap-2 lg:hidden">
                        <Select
                            value={sort.id}
                            onValueChange={(id) => {
                                table.setSorting([{ id, desc: sort.desc }]);
                                setPage(0);
                            }}
                        >
                            <SelectTrigger aria-label="Sort by"><SelectValue /></SelectTrigger>
                            <SelectContent>
                                {sortable.map((column) => (
                                    <SelectItem key={column.id} value={column.id}>{title(column.columnDef.header)}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <Button
                            variant="outline"
                            size="icon"
                            className="flex-none"
                            aria-label={sort.desc ? "Sort ascending" : "Sort descending"}
                            onClick={() => {
                                table.setSorting([{ id: sort.id, desc: !sort.desc }]);
                                setPage(0);
                            }}
                        >
                            {sort.desc ? <ArrowDown /> : <ArrowUp />}
                        </Button>
                    </div>
                )}
                {columnPicker && (
                    <DropdownMenu modal={false}>
                        <DropdownMenuTrigger asChild>
                            <Button variant="outline"><Columns3 /> Columns</Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            {hideable.map((column) => (
                                <DropdownMenuCheckboxItem
                                    key={column.id}
                                    checked={column.getIsVisible()}
                                    onCheckedChange={(on) => column.toggleVisibility(on === true)}
                                    onSelect={(e) => e.preventDefault()}
                                >
                                    {title(column.columnDef.header)}
                                </DropdownMenuCheckboxItem>
                            ))}
                        </DropdownMenuContent>
                    </DropdownMenu>
                )}
            </div>

            {shown.length === 0 ? (
                <p className="rounded-base border-2 border-border bg-secondary-background p-6 text-center text-sm text-muted-foreground">{empty}</p>
            ) : (
                <Table>
                    <TableHeader>
                        {table.getHeaderGroups().map((group) => (
                            <TableRow key={group.id}>
                                {group.headers.map((header) => {
                                    const direction = header.column.getIsSorted();
                                    if (!header.column.getCanSort()) {
                                        return (
                                            <TableHead key={header.id}>
                                                {title(header.column.columnDef.header) || <span className="sr-only">Actions</span>}
                                            </TableHead>
                                        );
                                    }
                                    return (
                                        <TableHead
                                            key={header.id}
                                            aria-sort={direction === "asc" ? "ascending" : direction === "desc" ? "descending" : "none"}
                                        >
                                            <button
                                                type="button"
                                                className="inline-flex items-center gap-1.5 rounded-base ring-offset-background focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 [&_svg]:size-4"
                                                onClick={() => {
                                                    header.column.toggleSorting();
                                                    setPage(0);
                                                }}
                                            >
                                                {title(header.column.columnDef.header)}
                                                {direction === "asc" ? <ArrowUp /> : direction === "desc" ? <ArrowDown /> : <ArrowUpDown className="text-muted-foreground" />}
                                            </button>
                                        </TableHead>
                                    );
                                })}
                            </TableRow>
                        ))}
                    </TableHeader>
                    <TableBody>
                        {shown.map((row) => (
                            <TableRow key={row.id} onOpen={() => onOpen(row.original)}>
                                {row.getVisibleCells().map((cell, index) => (
                                    <TableCell key={cell.id} label={index === 0 ? undefined : title(cell.column.columnDef.header) || undefined}>
                                        <table.FlexRender cell={cell} />
                                    </TableCell>
                                ))}
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            )}

            {pages > 1 && (
                <Pager page={current} pages={pages} total={rows.length} onPage={setPage} />
            )}
        </div>
    );
}