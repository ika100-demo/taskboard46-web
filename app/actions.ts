"use server";

import { createTask } from "@/lib/tasks/api";
import type { CreateTaskInput, CreateTaskResult } from "@/lib/tasks/types";
import { validateTitle } from "@/lib/tasks/validate";

export async function createTaskAction(input: CreateTaskInput): Promise<CreateTaskResult> {
  try {
    if (validateTitle(input?.title) !== null) return { kind: "invalid-title" };
    const due = input.due_date as unknown;
    const due_date = typeof due === "string" && due !== "" ? due : null;
    return await createTask({ title: input.title, due_date });
  } catch {
    return { kind: "failed" };
  }
}
