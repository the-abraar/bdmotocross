import { describe, it, expect } from "vitest";
import { isExec, isMentor } from "@/utils/roles";

describe("isExec", () => {
  it("is true for a primary or secondary exec role", () => {
    expect(isExec({ role: "exec" })).toBe(true);
    expect(isExec({ role: "mentor", secondary_role: "exec" })).toBe(true);
  });
  it("is false for other roles, no profile, or no session", () => {
    expect(isExec({ role: "rider", secondary_role: null })).toBe(false);
    expect(isExec(null)).toBe(false);
    expect(isExec(undefined)).toBe(false);
  });
});

describe("isMentor", () => {
  it("is true only for a primary or secondary mentor role", () => {
    expect(isMentor({ role: "mentor" })).toBe(true);
    expect(isMentor({ role: "exec", secondary_role: "mentor" })).toBe(true);
    expect(isMentor({ role: "cadet", secondary_role: null })).toBe(false);
  });
});
