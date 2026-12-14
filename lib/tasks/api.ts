import { logger } from "@/lib/logger";
import type { CreateTaskInput, CreateTaskResult, ListTasksResult, Task } from "@/lib/tasks/types";

export const API_TIMEOUT_MS = 5000;

type Call = "GET /tasks" | "POST /tasks";
type Failure = "timeout" | "unreachable" | "invalid_body" | "not_configured";
type Outcome = { response: Response } | { error: Failure };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isTask(value: unknown): value is Task {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.title === "string" &&
    (value.due_date === null || typeof value.due_date === "string")
  );
}

function isTaskArray(value: unknown): value is Task[] {
  return Array.isArray(value) && value.every(isTask);
}

function hasTitleError(body: unknown): boolean {
  if (!isRecord(body) || !Array.isArray(body.detail)) return false;
  return body.detail.some(
    (entry: unknown) =>
      isRecord(entry) && Array.isArray(entry.loc) && entry.loc[entry.loc.length - 1] === "title",
  );
}

function logFailure(call: Call, fields: { status: number } | { error: Failure }): void {
  if ("error" in fields && fields.error === "not_configured") {
    logger.error("task api call failed", { call, ...fields });
    return;
  }
  logger.warn("task api call failed", { call, ...fields });
}

async function request(init: RequestInit): Promise<Outcome> {
  const base = (process.env.TASKBOARD46_API_URL ?? "").replace(/\/$/, "");
  if (!base) return { error: "not_configured" };
  try {
    const response = await fetch(`${base}/tasks`, {
      ...init,
      cache: "no-store",
      signal: AbortSignal.timeout(API_TIMEOUT_MS),
    });
    return { response };
  } catch (err) {
    const name = err instanceof Error ? err.name : "";
    return { error: name === "TimeoutError" || name === "AbortError" ? "timeout" : "unreachable" };
  }
}

async function readJson(response: Response): Promise<{ ok: true; body: unknown } | { ok: false }> {
  try {
    return { ok: true, body: await response.json() };
  } catch {
    return { ok: false };
  }
}

export async function listTasks(): Promise<ListTasksResult> {
  const call: Call = "GET /tasks";
  const outcome = await request({});
  if ("error" in outcome) {
    logFailure(call, { error: outcome.error });
    return { ok: false };
  }
  const { response } = outcome;
  if (response.status !== 200) {
    logFailure(call, { status: response.status });
    return { ok: false };
  }
  const parsed = await readJson(response);
  if (!parsed.ok || !isTaskArray(parsed.body)) {
    logFailure(call, { error: "invalid_body" });
    return { ok: false };
  }
  return { ok: true, tasks: parsed.body };
}

export async function createTask(input: CreateTaskInput): Promise<CreateTaskResult> {
  const call: Call = "POST /tasks";
  const outcome = await request({
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: input.title.trim(), due_date: input.due_date }),
  });
  if ("error" in outcome) {
    logFailure(call, { error: outcome.error });
    return { kind: "failed" };
  }
  const { response } = outcome;
  if (response.status !== 201 && response.status !== 422) {
    logFailure(call, { status: response.status });
    return { kind: "failed" };
  }
  const parsed = await readJson(response);
  if (response.status === 422) {
    if (parsed.ok && hasTitleError(parsed.body)) return { kind: "invalid-title" };
    logFailure(call, parsed.ok ? { status: 422 } : { error: "invalid_body" });
    return { kind: "failed" };
  }
  if (!parsed.ok || !isTask(parsed.body)) {
    logFailure(call, { error: "invalid_body" });
    return { kind: "failed" };
  }
  return { kind: "created", task: parsed.body };
}
