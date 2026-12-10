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
import {
  PROFILE_FIELD_CATALOG,
  type ProfileFieldDefinition,
  type ProfileFieldGroup,
} from "@/lib/forms/prefill";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import {
  Check,
  ChevronDown,
  FileText,
  GraduationCap,
  GripVertical,
  Lock,
  Plus,
  Sparkles,
  User,
  UserCheck,
  X,
} from "lucide-react";
import { useI18n } from "@/context/I18nContext";
import { cn } from "@/lib/utils";

function newFieldId() {
  return "q_" + Math.random().toString(36).slice(2, 10);
}

const GROUP_META: Array<{
  id: ProfileFieldGroup;
  labelKey: string;
  Icon: typeof User;
}> = [
  { id: "identity", labelKey: "form_pf_group_identity", Icon: User },
  { id: "academic", labelKey: "form_pf_group_academic", Icon: GraduationCap },
  { id: "documents", labelKey: "form_pf_group_documents", Icon: FileText },
];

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

  const usedProfileKeys = new Set(
    fields.map((f) => f.profileKey).filter((k): k is NonNullable<FormField["profileKey"]> => !!k),
  );

  const addProfileField = (def: ProfileFieldDefinition) => {
    if (fields.length >= MAX_CUSTOM_FIELDS) return;
    if (usedProfileKeys.has(def.key)) return;
    onChange([
      ...fields,
      {
        id: newFieldId(),
        label: t(def.labelKey),
        type: def.defaultType,
        required: true,
        profileKey: def.key,
      },
    ]);
  };

  const addCustomField = () => {
    if (fields.length >= MAX_CUSTOM_FIELDS) return;
    onChange([...fields, { id: newFieldId(), label: "", type: "text", required: false }]);
  };

  const atLimit = fields.length >= MAX_CUSTOM_FIELDS;

  return (
    <div className="space-y-3.5">
      <div className="type-label font-semibold uppercase tracking-wider text-slate-500 tabular-nums">
        {t("form_questions")} ({fields.length + 1})
      </div>

      {/* Locked built-in University ID row (auto-resolves full student profile) */}
      <div className="space-y-2 rounded-2xl border border-border bg-white p-4 shadow-card">
        <div className="flex flex-wrap items-center gap-2">
          <span className="grid h-8 w-6 shrink-0 place-items-center text-slate-300">
            <GripVertical className="h-4 w-4" />
          </span>
          <Lock className="h-4 w-4 shrink-0 text-primary" />
          <span className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-900">
            {t("university_id")}
          </span>
          <div className="flex items-center gap-2.5">
            <StatusBadge tone="info" label={t("form_builtin_required")} />
            <Switch checked disabled aria-label={t("form_active")} />
          </div>
        </div>
        <p className="m-0 ps-8 text-xs leading-relaxed text-slate-500">
          {t("form_student_identity_desc")}
        </p>
      </div>

      {/* Draggable custom & profile-bound fields */}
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

      {/* Categorized Schema Field Picker + Custom Field */}
      {!locked && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="outline"
              disabled={atLimit}
              data-testid="form-add-field-btn"
              className="min-h-12 w-full rounded-2xl border-dashed border-primary/40 bg-white text-sm font-semibold text-primary hover:bg-primary/5 hover:text-primary gap-1.5"
            >
              <Plus className="h-4 w-4" />
              <span>{t("form_add_field_menu")}</span>
              <ChevronDown className="h-3.5 w-3.5 opacity-70" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="center"
            className="w-80 max-h-[380px] overflow-y-auto p-1.5"
          >
            {GROUP_META.map(({ id: groupId, labelKey, Icon }, gIdx) => {
              const items = PROFILE_FIELD_CATALOG.filter((item) => item.group === groupId);
              return (
                <DropdownMenuGroup key={groupId}>
                  {gIdx > 0 && <DropdownMenuSeparator />}
                  <DropdownMenuLabel className="flex items-center gap-1.5 px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <Icon className="h-3.5 w-3.5 text-slate-400" />
                    <span>{t(labelKey)}</span>
                  </DropdownMenuLabel>
                  {items.map((def) => {
                    const alreadyAdded = usedProfileKeys.has(def.key);
                    return (
                      <DropdownMenuItem
                        key={def.key}
                        disabled={alreadyAdded}
                        onClick={() => addProfileField(def)}
                        className="flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 cursor-pointer"
                        data-testid={`add-profile-field-${def.key}`}
                      >
                        <span className="truncate text-[13px] font-medium text-slate-800">
                          {t(def.labelKey)}
                        </span>
                        {alreadyAdded ? (
                          <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-emerald-600">
                            <Check className="h-3 w-3" />
                            <span>{t("form_field_added")}</span>
                          </span>
                        ) : (
                          <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500">
                            {t(`q_${def.defaultType}`)}
                          </span>
                        )}
                      </DropdownMenuItem>
                    );
                  })}
                </DropdownMenuGroup>
              );
            })}

            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={addCustomField}
              className="flex items-center gap-2.5 rounded-xl bg-blue-50/70 px-2.5 py-2.5 text-primary focus:bg-blue-100/70 focus:text-primary cursor-pointer"
              data-testid="add-custom-field-item"
            >
              <Sparkles className="h-4 w-4 shrink-0" />
              <div className="min-w-0">
                <div className="text-[13px] font-semibold leading-tight">
                  {t("form_custom_field")}
                </div>
                <div className="text-[11px] font-normal text-slate-500">
                  {t("form_custom_field_desc")}
                </div>
              </div>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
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
  const isProfileBound = Boolean(field.profileKey);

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
  const isMulti = field.type === "multi_choice";

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        "space-y-3 rounded-2xl border border-border bg-white p-4 shadow-card",
        isDragging && "z-10 shadow-shell ring-2 ring-primary/20",
      )}
    >
      {/* Top Row: Drag handle, Label Input, Type Select, Required, Delete */}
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
          className="h-9 w-7 shrink-0 cursor-grab text-slate-400 hover:bg-slate-100 hover:text-slate-600 active:cursor-grabbing disabled:cursor-default"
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
          className="min-w-[160px] flex-1 bg-slate-50/70 font-medium text-slate-900 focus-visible:bg-white"
        />

        <div className="w-full sm:w-40">
          <Select
            disabled={locked || isProfileBound}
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
            <SelectTrigger className={cn("bg-white", isProfileBound && "bg-slate-50/70")}>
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
                className="h-8 w-8 shrink-0 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
              >
                <X className="h-4 w-4" />
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Profile-bound visual indicator */}
      {isProfileBound && (
        <div className="flex items-center gap-1.5 ps-9 text-[11px] font-medium text-primary">
          <UserCheck className="h-3.5 w-3.5 shrink-0" />
          <span>{t("form_profile_bound_badge")}</span>
        </div>
      )}

      {/* Choice Options Container */}
      {!isProfileBound && hasChoices(field.type) && (
        <div className="space-y-2 rounded-xl border border-slate-100 bg-slate-50/70 p-3 sm:ms-9">
          <div className="space-y-2">
            {(options.length ? options : [""]).map((opt, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className={cn(
                    "h-3.5 w-3.5 shrink-0 border border-slate-300 bg-white",
                    isMulti ? "rounded-[4px]" : "rounded-full",
                  )}
                />
                <Input
                  disabled={locked}
                  maxLength={100}
                  value={opt}
                  placeholder={t("form_option_placeholder").replace("{index}", String(idx + 1))}
                  onChange={(e) => updateOption(idx, e.target.value)}
                  className="h-9 flex-1 bg-white"
                />
                {!locked && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    shape="pill"
                    onClick={() => removeOption(idx)}
                    aria-label={t("form_remove_option")}
                    className="h-7 w-7 shrink-0 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <X className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            ))}
          </div>
          {!locked && options.length < MAX_CHOICES && (
            <div className="ps-5.5 pt-0.5">
              <Button
                type="button"
                variant="pillSecondary"
                size="sm"
                onClick={addOption}
                className="h-7 gap-1 px-3 text-xs font-semibold text-primary border-slate-200 hover:bg-blue-50/60"
              >
                <Plus className="h-3 w-3" />
                <span>{t("form_add_option")}</span>
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
