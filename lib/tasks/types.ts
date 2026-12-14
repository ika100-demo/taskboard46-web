export type Task = { id: string; title: string; due_date: string | null };
export type ListTasksResult = { ok: true; tasks: Task[] } | { ok: false };
export type CreateTaskInput = { title: string; due_date: string | null };
export type CreateTaskResult =
  | { kind: "created"; task: Task }
  | { kind: "invalid-title" }
  | { kind: "failed" };
