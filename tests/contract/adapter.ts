// Project-owned: wires the contract check (tests/contract.test.ts) to the task form (spec 110).
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { vi } from "vitest";
import { createElement } from "react";

import { TaskBoard } from "@/app/_components/task-board";
import type { ContractAdapter, FieldErrors } from "@/lib/contract/engine";
import { validateTitle } from "@/lib/tasks/validate";

// The contract feeds the plain dotted field name ("title"); the provider's `loc` is a path array (["body", "title"]).
function asProviderBody(body: unknown): unknown {
  const detail = (body as { detail?: unknown } | null)?.detail;
  if (!Array.isArray(detail)) return body;
  return {
    ...(body as object),
    detail: detail.map((item: Record<string, unknown>) =>
      typeof item?.loc === "string" ? { ...item, loc: ["body", ...item.loc.split(".")] } : item,
    ),
  };
}

export const adapter: ContractAdapter = {
  base: () => ({ title: "Buy milk", due_date: null }),
  validate: (_endpoint, body): FieldErrors => {
    const message = validateTitle(body.title);
    return message === null ? {} : { title: message };
  },
  showResponse: async (_endpoint, response) => {
    cleanup();
    vi.stubEnv("TASKBOARD46_API_URL", "http://taskboard46-api.test");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify(asProviderBody(response.body)), { status: response.status })),
    );
    try {
      render(createElement(TaskBoard, { initial: { ok: true, tasks: [] } }));
      fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Buy milk" } });
      fireEvent.click(screen.getByRole("button", { name: "Add task" }));
      await waitFor(() => {
        const settled =
          document.getElementById("task-title-error") ||
          document.getElementById("task-form-error") ||
          screen.queryByRole("status")?.textContent;
        if (!settled) throw new Error("no outcome yet");
      });
      const fields: FieldErrors = {};
      const fieldMessage = document.querySelector("#task-title-error span:not([aria-hidden])");
      if (fieldMessage) fields.title = fieldMessage.textContent ?? "";
      const form = document.getElementById("task-form-error")?.textContent ?? undefined;
      return form === undefined ? { fields } : { fields, form };
    } finally {
      cleanup();
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
    }
  },
};
