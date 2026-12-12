import {
  STAFF_PRESET_SCOPES,
  sanitizeStaffScopes,
  type StaffPreset,
  type StaffPresetOrCustom,
} from "@/lib/rbac-shared";
import { StaffFormValues } from "./types";

export const EMPTY_STAFF_FORM: StaffFormValues = {
  email: "",
  name: "",
  role: "staff",
  staffScopes: sanitizeStaffScopes(STAFF_PRESET_SCOPES.MUSYRIF_SAKAN),
  staffTitle: "",
  currentPassword: "",
  password: "",
};

export const STAFF_PASSWORD_MIN_LENGTH = 8;

export const PRESET_LABEL_KEYS: Record<StaffPresetOrCustom, string> = {
  MUSYRIF_ASSISTANT: "preset_musyrif_assistant",
  MUSYRIF_SAKAN: "preset_musyrif_sakan",
  IDAROH_MINAH: "preset_idaroh_minah",
  SYUUN_THULLAB: "preset_syuun_thullab",
  CUSTOM: "preset_custom",
};

export const PRESET_DESC_KEYS: Record<StaffPreset, string> = {
  MUSYRIF_ASSISTANT: "preset_musyrif_assistant_desc",
  MUSYRIF_SAKAN: "preset_musyrif_sakan_desc",
  IDAROH_MINAH: "preset_idaroh_minah_desc",
  SYUUN_THULLAB: "preset_syuun_thullab_desc",
};
