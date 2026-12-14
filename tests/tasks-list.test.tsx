import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import HomePage from "@/app/page";
import { listTasks } from "@/lib/tasks/api";

vi.mock("@/lib/tasks/api", () => ({
  API_TIMEOUT_MS: 5000,
  listTasks: vi.fn(),
  createTask: vi.fn(),
}));
vi.mock("@/app/actions", () => ({ createTaskAction: vi.fn() }));

const mockedList = vi.mocked(listTasks);

async function renderPage() {
  render(await HomePage());
  return screen.getByRole("region", { name: "All tasks" });
}

describe("start page list", () => {
  beforeEach(() => {
    mockedList.mockReset();
  });

  it("AC-001.1 lists every task in API order with title and due date or No due date", async () => {
    mockedList.mockResolvedValue({
      ok: true,
      tasks: [
        { id: "b", title: "Write report", due_date: null },
        { id: "a", title: "Buy milk", due_date: "2026-12-20" },
        { id: "c", title: "Call Ann", due_date: "2027-01-02" },
      ],
    });
    const section = await renderPage();
    const items = within(section).getAllByRole("listitem");
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent("Write report");
    expect(items[0]).toHaveTextContent("No due date");
    expect(items[1]).toHaveTextContent("Buy milk");
    expect(items[1]).toHaveTextContent("2026-12-20");
    expect(items[1]).not.toHaveTextContent("No due date");
    expect(items[2]).toHaveTextContent("Call Ann");
    expect(items[2]).toHaveTextContent("2027-01-02");
  });

  it("AC-001.1 renders a task title as text, never as HTML", async () => {
    mockedList.mockResolvedValue({
      ok: true,
      tasks: [{ id: "x", title: "<b>bold</b>", due_date: null }],
    });
    const section = await renderPage();
    expect(within(section).getByRole("listitem")).toHaveTextContent("<b>bold</b>");
  });

  it("AC-001.2 shows No tasks yet and no list for an empty answer", async () => {
    mockedList.mockResolvedValue({ ok: true, tasks: [] });
    const section = await renderPage();
    expect(within(section).getByText("No tasks yet")).toBeInTheDocument();
    expect(within(section).queryByRole("list")).not.toBeInTheDocument();
  });

  it("AC-001.6 shows the load error and no list when the tasks could not be loaded", async () => {
    mockedList.mockResolvedValue({ ok: false });
    const section = await renderPage();
    expect(within(section).getByRole("alert")).toHaveTextContent(
      "Tasks could not be loaded. Please try again later.",
    );
    expect(within(section).queryByRole("list")).not.toBeInTheDocument();
    expect(within(section).queryByText("No tasks yet")).not.toBeInTheDocument();
    // the create form stays usable
    expect(screen.getByRole("button", { name: "Add task" })).toBeEnabled();
  });
});
