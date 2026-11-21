"use client";

import { ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react";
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
    <th className="text-start px-4 py-3 font-medium select-none">
      <button
        type="button"
        onClick={() => onSort(field)}
        className="group inline-flex items-center gap-1.5 hover:text-slate-900 transition-colors font-medium text-start"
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
      </button>
    </th>
  );
}
