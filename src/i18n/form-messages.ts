import type { FormMessages } from "@/components/forms/action-form";
import type { Dictionary } from "./dictionaries/en";

export function formMessages(t: Dictionary): FormMessages {
  return { errors: t.errors, success: t.success, loading: t.common.loading };
}
