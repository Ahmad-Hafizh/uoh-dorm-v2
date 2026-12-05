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
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { cn } from "@/lib/utils";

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
      <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        {t("form_questions")}
      </div>

      {/* Locked built-in University ID row (auto-resolves full student profile) */}
      <Card className="space-y-2 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="grid h-9 w-7 shrink-0 place-items-center text-slate-300">
            <GripVertical className="h-4 w-4" />
          </span>
          <span className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-900">
            {t("university_id")}
          </span>
          <div className="flex items-center gap-3">
            <div className="flex shrink-0 items-center gap-1.5 text-xs font-medium text-slate-700">
              <span>{t("question_required")}</span>
              <Checkbox checked disabled aria-label={t("question_required")} />
            </div>
            <span className="text-slate-200" aria-hidden="true">
              |
            </span>
            <div className="flex shrink-0 items-center gap-1.5 text-xs font-medium text-slate-700">
              <span>{t("form_active")}</span>
              <Switch checked disabled aria-label={t("form_active")} />
            </div>
          </div>
        </div>
        <p className="m-0 ps-9 text-xs leading-relaxed text-slate-500">
          {t("form_student_identity_desc")}
        </p>
      </Card>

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
        <Button
          type="button"
          variant="outline"
          onClick={addField}
          disabled={fields.length >= MAX_CUSTOM_FIELDS}
          className="min-h-11 w-full rounded-2xl border-dashed border-primary/40 bg-white text-sm font-semibold text-primary hover:bg-primary/5 hover:text-primary"
        >
          <Plus className="h-4 w-4" />
          <span>{t("form_add_field")}</span>
        </Button>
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
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: field.id, disabled: locked });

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

  const reqCheckboxId = `field-req-${field.id}`;

  return (
    <Card
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        "space-y-3.5 p-4",
        isDragging && "z-10 shadow-shell ring-2 ring-primary/20",
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          disabled={locked}
          aria-label={t("form_drag_reorder")}
          className="h-10 w-8 sm:h-9 sm:w-7 shrink-0 cursor-grab text-slate-400 hover:bg-slate-100 hover:text-slate-600 active:cursor-grabbing disabled:cursor-default"
        >
          <GripVertical className="h-4 w-4" />
        </Button>

        <Input
          required
          disabled={locked}
          maxLength={120}
          value={field.label}
          placeholder={t("form_field_label_placeholder")}
          onChange={(e) => onUpdate({ label: e.target.value })}
          className="min-w-[160px] flex-1 bg-slate-50/70 font-medium text-slate-900"
        />

        <div className="flex items-center gap-2 ms-auto sm:ms-0">
          <div className="flex shrink-0 items-center gap-1.5">
            <Label
              htmlFor={reqCheckboxId}
              className="cursor-pointer text-xs font-medium text-slate-700"
            >
              {t("question_required")}
            </Label>
            <Checkbox
              id={reqCheckboxId}
              checked={field.required}
              disabled={locked}
              onCheckedChange={(checked) => onUpdate({ required: checked === true })}
            />
          </div>

          {!locked && (
            <>
              <span className="text-slate-200" aria-hidden="true">
                |
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                shape="pill"
                onClick={onRemove}
                aria-label={t("form_remove_field")}
                className="shrink-0 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
              >
                <X className="h-4 w-4" />
              </Button>
            </>
          )}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 sm:ps-9">
        <div className="grid gap-1.5">
          <span className="text-xs font-semibold text-slate-600">{t("question_type")}</span>
          <Select
            disabled={locked}
            value={field.type}
            onValueChange={(v) => {
              const nextType = v as FieldType;
              onUpdate({
                type: nextType,
                options: hasChoices(nextType)
                  ? field.options?.length
                    ? field.options
                    : [""]
                  : undefined,
              });
            }}
          >
            <SelectTrigger className="bg-slate-50/70">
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
            <span className="text-xs font-semibold text-slate-600">{t("question_options")}</span>
            <div className="space-y-1.5">
              {(options.length ? options : [""]).map((opt, idx) => (
                <div key={idx} className="flex items-center gap-1.5">
                  <Input
                    disabled={locked}
                    maxLength={100}
                    value={opt}
                    placeholder={t("form_option_placeholder").replace("{index}", String(idx + 1))}
                    onChange={(e) => updateOption(idx, e.target.value)}
                    className="flex-1 bg-slate-50/70"
                  />
                  {!locked && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      shape="pill"
                      onClick={() => removeOption(idx)}
                      aria-label={t("form_remove_option")}
                      className="shrink-0 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
            {!locked && options.length < MAX_CHOICES && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={addOption}
                className="w-fit gap-1 px-2 text-xs font-semibold text-primary hover:bg-primary/5 hover:text-primary"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t("form_add_option")}</span>
              </Button>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}
