"use client";

import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  CUSTOM_FIELD_TYPES,
  MAX_CHOICES,
  MAX_CUSTOM_FIELDS,
  hasChoices,
  type FieldType,
  type FormField,
} from "@/lib/forms/fields";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { GripVertical, Plus, X } from "lucide-react";
import { useI18n } from "@/context/I18nContext";

function newFieldId() {
  return "q_" + Math.random().toString(36).slice(2, 10);
}

export function FieldBuilder({
  fields,
  onChange,
  locked = false,
}: {
  fields: FormField[];
  onChange: (next: FormField[]) => void;
  locked?: boolean;
}) {
  const { t } = useI18n();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const update = (id: string, patch: Partial<FormField>) =>
    onChange(fields.map((f) => (f.id === id ? { ...f, ...patch } : f)));

  const remove = (id: string) => onChange(fields.filter((f) => f.id !== id));

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const from = fields.findIndex((f) => f.id === active.id);
    const to = fields.findIndex((f) => f.id === over.id);
    if (from !== -1 && to !== -1) {
      onChange(arrayMove(fields, from, to));
    }
  };

  const addField = () => {
    if (fields.length >= MAX_CUSTOM_FIELDS) return;
    onChange([...fields, { id: newFieldId(), label: "", type: "text", required: false }]);
  };

  return (
    <div className="space-y-3.5">
      <div className="text-[13px] font-semibold text-[#737373]">{t("form_questions")}</div>

      {/* Locked built-in University ID row (auto-resolves full student profile) */}
      <div className="rounded-[14px] bg-white px-4 py-4 shadow-[0_1px_2px_rgba(0,0,0,.04)] space-y-2">
        <div className="flex items-center gap-2.5">
          <span className="h-9 w-6 grid place-items-center text-[#242427]/35 shrink-0">
            <GripVertical className="h-4 w-4" />
          </span>
          <span className="flex-1 min-w-0 truncate text-[15px] font-semibold text-[#242427]">
            {t("university_id")}
          </span>
          <label className="flex shrink-0 items-center gap-1.5 text-xs font-medium text-[#242427]">
            {t("question_required")}
            <input
              type="checkbox"
              checked
              disabled
              className="h-4 w-4 rounded accent-[#0864fc] cursor-not-allowed"
            />
          </label>
          <span className="text-sm text-[#242427]/20">|</span>
          <span className="flex shrink-0 items-center gap-1.5 text-xs font-medium text-[#242427]">
            {t("form_active")}
            <Switch checked disabled />
          </span>
        </div>
        <p className="ps-8 text-xs text-[#77777f] leading-relaxed m-0">
          {t("form_student_identity_desc")}
        </p>
      </div>

      {/* Draggable custom fields */}
      {fields.length > 0 && (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={fields.map((f) => f.id)} strategy={verticalListSortingStrategy}>
            <div className="space-y-3">
              {fields.map((f) => (
                <SortableFieldRow
                  key={f.id}
                  field={f}
                  locked={locked}
                  onUpdate={(patch) => update(f.id, patch)}
                  onRemove={() => remove(f.id)}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}

      {!locked && (
        <button
          type="button"
          onClick={addField}
          disabled={fields.length >= MAX_CUSTOM_FIELDS}
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border-2 border-[#003b9e] bg-transparent px-4 text-[15px] font-semibold text-[#003b9e] hover:bg-[#003b9e]/5 disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          {t("form_add_field")}
        </button>
      )}
    </div>
  );
}

function SortableFieldRow({
  field,
  locked,
  onUpdate,
  onRemove,
}: {
  field: FormField;
  locked: boolean;
  onUpdate: (patch: Partial<FormField>) => void;
  onRemove: () => void;
}) {
  const { t } = useI18n();
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: field.id, disabled: locked });

  const options = field.options ?? [];

  const updateOption = (idx: number, val: string) => {
    const next = [...options];
    next[idx] = val;
    onUpdate({ options: next });
  };

  const removeOption = (idx: number) => {
    const next = options.filter((_, i) => i !== idx);
    onUpdate({ options: next.length ? next : [""] });
  };

  const addOption = () => {
    if (options.length >= MAX_CHOICES) return;
    onUpdate({ options: [...options, ""] });
  };

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`rounded-[14px] bg-white px-4 py-4 space-y-3.5 ${
        isDragging ? "z-10 shadow-[0_12px_30px_rgba(0,0,0,.16)]" : "shadow-[0_1px_2px_rgba(0,0,0,.04)]"
      }`}
    >
      <div className="flex items-center gap-2">
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          disabled={locked}
          className="h-9 w-7 grid place-items-center rounded-lg text-[#242427]/60 hover:bg-black/5 cursor-grab active:cursor-grabbing disabled:cursor-default disabled:opacity-35 shrink-0"
          aria-label="Drag to reorder"
        >
          <GripVertical className="h-4 w-4" />
        </button>

        <input
          required
          disabled={locked}
          maxLength={120}
          value={field.label}
          placeholder={t("form_field_label_placeholder")}
          onChange={(e) => onUpdate({ label: e.target.value })}
          className="min-h-10 flex-1 min-w-0 rounded-lg bg-[#f7f7f7] px-3.5 text-[15px] font-semibold text-[#242427] placeholder:font-normal placeholder:text-[#77777f]/70 border border-transparent focus:border-[#0864fc] focus:outline-none disabled:opacity-75"
        />

        <label className="flex shrink-0 cursor-pointer items-center gap-1.5 text-xs font-medium text-[#242427]">
          {t("question_required")}
          <input
            type="checkbox"
            checked={field.required}
            disabled={locked}
            onChange={(e) => onUpdate({ required: e.target.checked })}
            className="h-4 w-4 cursor-pointer rounded accent-[#0864fc] disabled:cursor-not-allowed"
          />
        </label>

        {!locked && (
          <>
            <span className="text-sm text-[#242427]/20">|</span>
            <button
              type="button"
              onClick={onRemove}
              aria-label="Remove field"
              className="h-9 w-9 grid place-items-center rounded-full text-[#d25561] hover:bg-[#d25561]/10 shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </>
        )}
      </div>

      <div className="grid gap-3 ps-9 sm:grid-cols-2">
        <div className="grid gap-1">
          <span className="text-xs font-semibold text-[#737373]">{t("question_type")}</span>
          <Select
            disabled={locked}
            value={field.type}
            onValueChange={(v) => {
              const nextType = v as FieldType;
              onUpdate({
                type: nextType,
                options: hasChoices(nextType) ? (field.options?.length ? field.options : [""]) : undefined,
              });
            }}
          >
            <SelectTrigger className="min-h-10 rounded-xl border-0 bg-[#f7f7f7] text-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CUSTOM_FIELD_TYPES.map((ft) => (
                <SelectItem key={ft} value={ft}>
                  {t(`q_${ft}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {hasChoices(field.type) && (
          <div className="grid gap-1.5">
            <span className="text-xs font-semibold text-[#737373]">{t("question_options")}</span>
            <div className="space-y-1.5">
              {(options.length ? options : [""]).map((opt, idx) => (
                <div key={idx} className="flex items-center gap-1.5">
                  <input
                    disabled={locked}
                    maxLength={100}
                    value={opt}
                    placeholder={`Option ${idx + 1}`}
                    onChange={(e) => updateOption(idx, e.target.value)}
                    className="min-h-9 flex-1 rounded-lg bg-[#f7f7f7] px-3 text-xs text-[#242427] border border-transparent focus:border-[#0864fc] focus:outline-none"
                  />
                  {!locked && (
                    <button
                      type="button"
                      onClick={() => removeOption(idx)}
                      className="h-8 w-8 rounded-full grid place-items-center text-[#77777f] hover:text-[#d25561]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
            {!locked && options.length < MAX_CHOICES && (
              <button
                type="button"
                onClick={addOption}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0864fc] hover:underline w-fit pt-0.5"
              >
                <Plus className="h-3.5 w-3.5" />
                {t("form_add_option")}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
