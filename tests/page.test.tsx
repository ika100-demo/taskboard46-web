import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { FeatureCard } from "@/app/_components/feature-card";
import * as icons from "@/app/_components/icons";
import Loading from "@/app/loading";
import HomePage from "@/app/page";

vi.mock("@/app/actions", () => ({ createTaskAction: vi.fn() }));

describe("HomePage", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  async function renderPage() {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify([]), { status: 200 })));
    render(await HomePage());
  }

  it("owns the main landmark the skip link targets", async () => {
    await renderPage();
    expect(screen.getByRole("main")).toHaveAttribute("id", "main-content");
  });

  it("renders the Tasks heading as the only level-1 heading", async () => {
    await renderPage();
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual(["Tasks"]);
  });

  it("orders the sections New task, All tasks", async () => {
    await renderPage();
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual(["New task", "All tasks"]);
  });
});

describe("kept template components", () => {
  it("render a feature card with every icon", () => {
    const all = Object.values(icons);
    render(
      <ul>
        {all.map((Icon, i) => (
          <FeatureCard key={i} icon={<Icon />} title={`Card ${i}`}>
            text
          </FeatureCard>
        ))}
      </ul>,
    );
    expect(screen.getAllByRole("listitem")).toHaveLength(all.length);
  });
});

describe("Loading", () => {
  it("shows the heading, the All tasks section and the loading text", () => {
    render(<Loading />);
    expect(screen.getByRole("main")).toHaveAttribute("id", "main-content");
    expect(screen.getByRole("heading", { level: 1, name: "Tasks" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "All tasks" })).toBeInTheDocument();
    expect(screen.getByText("Loading tasks…")).toBeInTheDocument();
  });
});
