"use client";

import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TableHead } from "@/components/ui/table";
import { SortField, SortOrder } from "../_lib/types";

export function SortHeader({
  label,
  field,
  current,
  order,
  onSort,
}: {
  label: string;
  field: SortField;
  current: SortField;
  order: SortOrder;
  onSort: (field: SortField) => void;
}) {
  const isSorted = current === field;
  return (
    <TableHead className="select-none">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => onSort(field)}
        className="group -mx-2 min-h-0 h-auto px-2 py-1 text-xs font-semibold text-slate-500 hover:bg-transparent hover:text-slate-900 gap-1.5"
      >
        <span>{label}</span>
        {isSorted ? (
          order === "asc" ? (
            <ArrowUp className="h-3.5 w-3.5 text-primary shrink-0" />
          ) : (
            <ArrowDown className="h-3.5 w-3.5 text-primary shrink-0" />
          )
        ) : (
          <ArrowUpDown className="h-3.5 w-3.5 opacity-30 group-hover:opacity-70 transition-opacity shrink-0" />
        )}
      </Button>
    </TableHead>
  );
}
