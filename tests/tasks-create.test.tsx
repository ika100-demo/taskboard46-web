import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createTaskAction } from "@/app/actions";
import { TaskBoard } from "@/app/_components/task-board";

vi.mock("@/app/actions", () => ({ createTaskAction: vi.fn() }));

const action = vi.mocked(createTaskAction);

const TITLE_INVALID = "Title must be 1 to 200 characters";
const SAVE_FAILED = "The task could not be saved. Please try again.";

function board(initial: Parameters<typeof TaskBoard>[0]["initial"] = { ok: true, tasks: [] }) {
  render(<TaskBoard initial={initial} />);
  return {
    title: screen.getByLabelText("Title") as HTMLInputElement,
    due: screen.getByLabelText("Due date (optional)") as HTMLInputElement,
    submit: () => fireEvent.click(screen.getByRole("button", { name: /Add task|Adding/ })),
  };
}

describe("create form", () => {
  beforeEach(() => {
    action.mockReset();
  });

  it("AC-001.3 sends the trimmed title and due date, appends the created task and clears the form", async () => {
    action.mockResolvedValue({ kind: "created", task: { id: "n1", title: "Buy milk", due_date: "2026-12-20" } });
    const existing = { id: "e1", title: "Existing", due_date: null };
    const f = board({ ok: true, tasks: [existing] });
    fireEvent.change(f.title, { target: { value: "  Buy milk  " } });
    fireEvent.change(f.due, { target: { value: "2026-12-20" } });
    f.submit();

    const section = screen.getByRole("region", { name: "All tasks" });
    await waitFor(() => expect(within(section).getAllByRole("listitem")).toHaveLength(2));
    const items = within(section).getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("Existing");
    expect(items[1]).toHaveTextContent("Buy milk");
    expect(items[1]).toHaveTextContent("2026-12-20");
    expect(action).toHaveBeenCalledTimes(1);
    const arg = action.mock.calls[0][0];
    expect(arg.title.trim()).toBe("Buy milk");
    expect(arg.due_date).toBe("2026-12-20");
    await waitFor(() => expect(f.title.value).toBe(""));
    expect(f.due.value).toBe("");
    expect(await screen.findByRole("status")).toHaveTextContent("Task added.");
  });

  it("AC-001.3 sends due_date null when no date is picked and replaces the empty text with a list", async () => {
    action.mockResolvedValue({ kind: "created", task: { id: "n1", title: "First", due_date: null } });
    const f = board({ ok: true, tasks: [] });
    expect(screen.getByText("No tasks yet")).toBeInTheDocument();
    fireEvent.change(f.title, { target: { value: "First" } });
    f.submit();
    const item = await screen.findByRole("listitem");
    expect(item).toHaveTextContent("First");
    expect(item).toHaveTextContent("No due date");
    expect(screen.queryByText("No tasks yet")).not.toBeInTheDocument();
    expect(action.mock.calls[0][0]).toEqual({ title: "First", due_date: null });
  });

  it.each([
    ["empty", ""],
    ["only whitespace", "    "],
    ["longer than 200 after trimming", "x".repeat(201)],
  ])("AC-001.4 rejects a title that is %s without calling the server", async (_name, value) => {
    const f = board();
    fireEvent.change(f.title, { target: { value } });
    fireEvent.change(f.due, { target: { value: "2026-12-20" } });
    f.submit();
    const error = await screen.findByText(TITLE_INVALID);
    expect(error.closest("#task-title-error")).not.toBeNull();
    expect(f.title).toHaveAttribute("aria-invalid", "true");
    expect(f.title).toHaveAttribute("aria-describedby", "task-title-error");
    expect(f.title.value).toBe(value);
    expect(f.due.value).toBe("2026-12-20");
    expect(action).not.toHaveBeenCalled();
  });

  it("AC-001.4 accepts titles of exactly 1 and 200 characters after trimming", async () => {
    action.mockResolvedValue({ kind: "created", task: { id: "n", title: "x", due_date: null } });
    const f = board();
    fireEvent.change(f.title, { target: { value: ` ${"x".repeat(200)} ` } });
    f.submit();
    await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
    expect(screen.queryByText(TITLE_INVALID)).not.toBeInTheDocument();
  });

  it("AC-001.5 shows the title error and keeps values when the API names title in a 422", async () => {
    action.mockResolvedValue({ kind: "invalid-title" });
    const f = board();
    fireEvent.change(f.title, { target: { value: "Looks valid" } });
    fireEvent.change(f.due, { target: { value: "2026-12-21" } });
    f.submit();
    const error = await screen.findByText(TITLE_INVALID);
    expect(error.closest("#task-title-error")).not.toBeNull();
    expect(f.title).toHaveAttribute("aria-invalid", "true");
    expect(f.title.value).toBe("Looks valid");
    expect(f.due.value).toBe("2026-12-21");
    expect(screen.queryByText(SAVE_FAILED)).not.toBeInTheDocument();
  });

  it("AC-001.7 shows the save error and keeps values when saving failed", async () => {
    action.mockResolvedValue({ kind: "failed" });
    const f = board({ ok: true, tasks: [{ id: "e", title: "Existing", due_date: null }] });
    fireEvent.change(f.title, { target: { value: "Keep me" } });
    fireEvent.change(f.due, { target: { value: "2026-12-22" } });
    f.submit();
    expect(await screen.findByRole("alert")).toHaveTextContent(SAVE_FAILED);
    expect(f.title.value).toBe("Keep me");
    expect(f.due.value).toBe("2026-12-22");
    expect(screen.queryByText(TITLE_INVALID)).not.toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
  });
});
