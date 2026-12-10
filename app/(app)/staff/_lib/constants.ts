import { StaffFormValues } from "./types";

export const EMPTY_STAFF_FORM: StaffFormValues = {
  email: "",
  name: "",
  role: "staff",
  currentPassword: "",
  password: "",
};

export const STAFF_PASSWORD_MIN_LENGTH = 8;
