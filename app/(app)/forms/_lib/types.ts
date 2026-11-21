export type QuestionType =
  | "text"
  | "textarea"
  | "single_choice"
  | "multi_choice"
  | "dropdown"
  | "number"
  | "date"
  | "time"
  | "file";
export interface Question {
  id: string;
  label: string;
  type: QuestionType;
  required: boolean;
  is_required?: boolean;
  options?: string[] | null;
}
export interface FormRecord {
  id: string;
  title: string;
  description: string;
  is_active: boolean;
  closes_at?: string | null;
  is_closed?: boolean;
  questions: Question[];
  response_count: number;
  my_submitted?: boolean;
}
export type Answer = string | string[];
export interface FormResponse {
  id: string;
  user_name: string;
  submitted_at: string;
  updated_at: string | null;
  answers: Record<string, Answer>;
}
export type BuilderQuestion = Omit<Question, "options"> & { options: string[] };
