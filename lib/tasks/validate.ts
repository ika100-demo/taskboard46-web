import { TITLE_INVALID } from "@/lib/tasks/messages";

/** Returns TITLE_INVALID when `title` is not a string or its trimmed length is outside 1..200, else null. */
export function validateTitle(title: unknown): string | null {
  if (typeof title !== "string") return TITLE_INVALID;
  const length = title.trim().length;
  return length < 1 || length > 200 ? TITLE_INVALID : null;
}
