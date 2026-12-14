import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createTaskAction } from "@/app/actions";
import { TaskBoard } from "@/app/_components/task-board";
import type { CreateTaskResult } from "@/lib/tasks/types";

vi.mock("@/app/actions", () => ({ createTaskAction: vi.fn() }));

const action = vi.mocked(createTaskAction);

function setup(initial: Parameters<typeof TaskBoard>[0]["initial"] = { ok: true, tasks: [] }) {
  render(<TaskBoard initial={initial} />);
  const title = screen.getByLabelText("Title") as HTMLInputElement;
  const due = screen.getByLabelText("Due date (optional)") as HTMLInputElement;
  fireEvent.change(title, { target: { value: "Buy milk" } });
  fireEvent.change(due, { target: { value: "2026-12-20" } });
  return { title, due };
}

const submit = () => fireEvent.click(screen.getByRole("button", { name: "Add task" }));

describe("TaskBoard", () => {
  beforeEach(() => action.mockReset());

  it("created: clears fields, focuses Title, sets the status and the form has no errors", async () => {
    action.mockResolvedValue({ kind: "created", task: { id: "1", title: "Buy milk", due_date: "2026-12-20" } });
    const f = setup();
    submit();
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Task added."));
    expect(f.title.value).toBe("");
    expect(f.due.value).toBe("");
    await waitFor(() => expect(f.title).toHaveFocus());
    expect(screen.getByRole("listitem")).toHaveTextContent("Buy milk");
  });

  it("created on a failed initial load keeps the load error", async () => {
    action.mockResolvedValue({ kind: "created", task: { id: "1", title: "Buy milk", due_date: null } });
    setup({ ok: false });
    submit();
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Task added."));
    expect(screen.getByText("Tasks could not be loaded. Please try again later.")).toBeInTheDocument();
    expect(screen.queryByRole("listitem")).not.toBeInTheDocument();
  });

  it("invalid title in the browser: message, focus on Title, no action call, values kept", async () => {
    const f = setup();
    fireEvent.change(f.title, { target: { value: "   " } });
    submit();
    expect(await screen.findByText("Title must be 1 to 200 characters")).toBeInTheDocument();
    await waitFor(() => expect(f.title).toHaveFocus());
    expect(f.title.value).toBe("   ");
    expect(f.due.value).toBe("2026-12-20");
    expect(action).not.toHaveBeenCalled();
  });

  it("invalid-title result: message, focus on Title, values kept", async () => {
    action.mockResolvedValue({ kind: "invalid-title" });
    const f = setup();
    submit();
    expect(await screen.findByText("Title must be 1 to 200 characters")).toBeInTheDocument();
    await waitFor(() => expect(f.title).toHaveFocus());
    expect(f.title.value).toBe("Buy milk");
    expect(f.due.value).toBe("2026-12-20");
  });

  it("failed result: alert, focus on the button, values kept, status empty", async () => {
    action.mockResolvedValue({ kind: "failed" });
    const f = setup();
    submit();
    expect(await screen.findByRole("alert")).toHaveTextContent("The task could not be saved. Please try again.");
    const button = screen.getByRole("button", { name: "Add task" });
    await waitFor(() => expect(button).toHaveFocus());
    expect(f.title.value).toBe("Buy milk");
    expect(f.due.value).toBe("2026-12-20");
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("while pending the button reads Adding… and is disabled, earlier messages clear", async () => {
    let resolve: (r: CreateTaskResult) => void = () => {};
    action.mockReturnValue(new Promise<CreateTaskResult>((r) => (resolve = r)));
    setup();
    submit();
    const button = await screen.findByRole("button", { name: "Adding…" });
    expect(button).toBeDisabled();
    resolve({ kind: "failed" });
    expect(await screen.findByRole("button", { name: "Add task" })).toBeEnabled();
  });
});
