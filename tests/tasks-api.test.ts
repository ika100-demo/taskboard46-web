import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createTaskAction } from "@/app/actions";
import { createTask, listTasks } from "@/lib/tasks/api";

const fetchMock = vi.fn();

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("TASKBOARD46_API_URL", "http://api.test");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("listTasks (GET /tasks)", () => {
  it("AC-001.1 returns the tasks in API order from a 200 array", async () => {
    const tasks = [
      { id: "2", title: "B", due_date: null },
      { id: "1", title: "A", due_date: "2026-12-20" },
    ];
    fetchMock.mockResolvedValue(json(200, tasks));
    await expect(listTasks()).resolves.toEqual({ ok: true, tasks });
    const [url] = fetchMock.mock.calls[0];
    expect(String(url)).toBe("http://api.test/tasks");
  });

  it("AC-001.2 returns ok with no tasks for []", async () => {
    fetchMock.mockResolvedValue(json(200, []));
    await expect(listTasks()).resolves.toEqual({ ok: true, tasks: [] });
  });

  it("AC-001.6 fails when the API cannot be reached", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    await expect(listTasks()).resolves.toEqual({ ok: false });
  });

  it("AC-001.6 passes a 5 second timeout signal and fails on timeout", async () => {
    const timeoutSpy = vi.spyOn(AbortSignal, "timeout");
    fetchMock.mockRejectedValue(new DOMException("timed out", "TimeoutError"));
    await expect(listTasks()).resolves.toEqual({ ok: false });
    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect(timeoutSpy).toHaveBeenCalledWith(5000);
    expect(init.signal).toBeInstanceOf(AbortSignal);
    timeoutSpy.mockRestore();
    expect(init.cache).toBe("no-store");
  });

  it.each([
    ["a 500 status", () => json(500, [])],
    ["a 204 status", () => new Response(null, { status: 204 })],
    ["a non-array body", () => json(200, { tasks: [] })],
    ["an item of the wrong shape", () => json(200, [{ id: "1", title: 5, due_date: null }])],
    ["a non-JSON body", () => new Response("<html>", { status: 200 })],
  ])("AC-001.6 fails on %s", async (_name, make) => {
    fetchMock.mockResolvedValue(make());
    await expect(listTasks()).resolves.toEqual({ ok: false });
  });

  it("AC-001.6 fails when TASKBOARD46_API_URL is unset", async () => {
    vi.stubEnv("TASKBOARD46_API_URL", "");
    await expect(listTasks()).resolves.toEqual({ ok: false });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("createTask (POST /tasks)", () => {
  const created = { id: "n", title: "Buy milk", due_date: "2026-12-20" };

  it("AC-001.3 posts the trimmed title and due_date as JSON and maps 201 to created", async () => {
    fetchMock.mockResolvedValue(json(201, created));
    const result = await createTask({ title: "  Buy milk ", due_date: "2026-12-20" });
    expect(result).toEqual({ kind: "created", task: created });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(String(url)).toBe("http://api.test/tasks");
    expect(init.method).toBe("POST");
    expect(new Headers(init.headers).get("content-type")).toContain("application/json");
    expect(JSON.parse(String(init.body))).toEqual({ title: "Buy milk", due_date: "2026-12-20" });
  });

  it("AC-001.3 sends due_date null when there is none", async () => {
    fetchMock.mockResolvedValue(json(201, { id: "n", title: "T", due_date: null }));
    await createTask({ title: "T", due_date: null });
    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect(JSON.parse(String(init.body))).toEqual({ title: "T", due_date: null });
  });

  it("AC-001.5 maps a 422 whose detail loc ends in title to invalid-title", async () => {
    fetchMock.mockResolvedValue(json(422, { detail: [{ loc: ["body", "title"], msg: "too long", type: "x" }] }));
    await expect(createTask({ title: "T", due_date: null })).resolves.toEqual({ kind: "invalid-title" });
  });

  it("AC-001.7 maps a 422 naming only another field to failed", async () => {
    fetchMock.mockResolvedValue(json(422, { detail: [{ loc: ["body", "due_date"], msg: "bad", type: "x" }] }));
    await expect(createTask({ title: "T", due_date: null })).resolves.toEqual({ kind: "failed" });
  });

  it("AC-001.7 maps unreachable and timeout to failed", async () => {
    const timeoutSpy = vi.spyOn(AbortSignal, "timeout");
    fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"));
    await expect(createTask({ title: "T", due_date: null })).resolves.toEqual({ kind: "failed" });
    fetchMock.mockRejectedValueOnce(new DOMException("timed out", "TimeoutError"));
    await expect(createTask({ title: "T", due_date: null })).resolves.toEqual({ kind: "failed" });
    const init = fetchMock.mock.calls[1][1] as RequestInit;
    expect(timeoutSpy).toHaveBeenCalledWith(5000);
    expect(init.signal).toBeInstanceOf(AbortSignal);
    timeoutSpy.mockRestore();
  });

  it.each([
    ["503", () => json(503, {})],
    ["400", () => json(400, {})],
    ["200", () => json(200, { id: "n", title: "T", due_date: null })],
    ["a non-JSON 201", () => new Response("ok", { status: 201 })],
    ["a 201 of the wrong shape", () => json(201, { nope: true })],
  ])("AC-001.7 maps %s to failed", async (_name, make) => {
    fetchMock.mockResolvedValue(make());
    await expect(createTask({ title: "T", due_date: null })).resolves.toEqual({ kind: "failed" });
  });
});

describe("createTaskAction", () => {
  it("AC-001.4 rejects an invalid title as invalid-title without calling the API", async () => {
    for (const title of ["", "   ", "x".repeat(201)]) {
      await expect(createTaskAction({ title, due_date: null })).resolves.toEqual({ kind: "invalid-title" });
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("AC-001.3 turns an empty due_date into null and returns the created task", async () => {
    const task = { id: "n", title: "T", due_date: null };
    fetchMock.mockResolvedValue(json(201, task));
    await expect(createTaskAction({ title: "T", due_date: "" })).resolves.toEqual({ kind: "created", task });
    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect(JSON.parse(String(init.body))).toEqual({ title: "T", due_date: null });
  });

  it("AC-001.7 never throws when the API is down", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    await expect(createTaskAction({ title: "T", due_date: null })).resolves.toEqual({ kind: "failed" });
  });
});
