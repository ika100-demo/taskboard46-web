import { describe, expect, it } from "vitest";
import { TITLE_INVALID } from "@/lib/tasks/messages";
import { validateTitle } from "@/lib/tasks/validate";

describe("validateTitle", () => {
  it("AC-001.4: rejects an empty title", () => {
    expect(validateTitle("")).toBe(TITLE_INVALID);
  });
  it("AC-001.4: rejects a whitespace-only title", () => {
    expect(validateTitle("   ")).toBe(TITLE_INVALID);
  });
  it("AC-001.4: rejects a missing title", () => {
    expect(validateTitle(undefined)).toBe(TITLE_INVALID);
  });
  it("AC-001.4: accepts a one-character title", () => {
    expect(validateTitle("x")).toBeNull();
  });
  it("AC-001.4: accepts 200 characters", () => {
    expect(validateTitle("x".repeat(200))).toBeNull();
  });
  it("AC-001.4: rejects 201 characters", () => {
    expect(validateTitle("x".repeat(201))).toBe(TITLE_INVALID);
  });
  it("AC-001.4: counts the length after trimming", () => {
    expect(validateTitle(`  ${"x".repeat(200)}  `)).toBeNull();
  });
});
