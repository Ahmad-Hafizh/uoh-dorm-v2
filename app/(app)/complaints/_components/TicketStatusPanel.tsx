"use client";

import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ComplaintStatus, ComplaintPriority } from "../_lib/types";
import { TicketDetailModalState } from "../_lib/useTicketDetailModal";

export function TicketStatusPanel({ state }: { state: TicketDetailModalState }) {
  const {
    isStaff,
    t,
    statusVal,
    setStatusVal,
    updateTicketMeta,
    updatingTicket,
    priorityVal,
    setPriorityVal,
    assignedVal,
    setAssignedVal,
    staffList,
  } = state;

  if (!isStaff) return null;

  return (
    <div className="grid grid-cols-1 gap-3 rounded-2xl border border-border-subtle bg-slate-50/80 p-3.5 sm:grid-cols-3">
      <div className="space-y-1.5">
        <Label className="text-xs font-semibold text-slate-600">{t("status")}</Label>
        <Select
          value={statusVal}
          onValueChange={(v) => {
            setStatusVal(v as ComplaintStatus);
            updateTicketMeta({ status: v as ComplaintStatus });
          }}
          disabled={updatingTicket}
        >
          <SelectTrigger className="bg-white">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="PENDING">{t("status_pending")}</SelectItem>
            <SelectItem value="ASSIGNED">{t("status_assigned")}</SelectItem>
            <SelectItem value="IN_PROGRESS">{t("status_in_progress")}</SelectItem>
            <SelectItem value="RESOLVED">{t("status_resolved")}</SelectItem>
            <SelectItem value="REJECTED">{t("status_rejected")}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5">
        <Label className="text-xs font-semibold text-slate-600">{t("priority")}</Label>
        <Select
          value={priorityVal}
          onValueChange={(v) => {
            setPriorityVal(v as ComplaintPriority);
            updateTicketMeta({ priority: v as ComplaintPriority });
          }}
          disabled={updatingTicket}
        >
          <SelectTrigger className="bg-white">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="LOW">{t("priority_low")}</SelectItem>
            <SelectItem value="MEDIUM">{t("priority_medium")}</SelectItem>
            <SelectItem value="HIGH">{t("priority_high")}</SelectItem>
            <SelectItem value="URGENT">{t("priority_urgent")}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5">
        <Label className="text-xs font-semibold text-slate-600">{t("assigned_to")}</Label>
        <Select
          value={assignedVal}
          onValueChange={(v) => {
            setAssignedVal(v);
            updateTicketMeta({ assigned_to_id: v === "UNASSIGNED" ? null : v });
          }}
          disabled={updatingTicket}
        >
          <SelectTrigger className="bg-white">
            <SelectValue placeholder={t("unassigned")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="UNASSIGNED">{t("unassigned")}</SelectItem>
            {staffList.map((st) => (
              <SelectItem key={st.id} value={st.id}>
                {st.name} ({st.role})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
