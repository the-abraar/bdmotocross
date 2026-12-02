import { describe, it, expect } from "vitest";
import { loginErrorText } from "@/utils/authErrors";

describe("loginErrorText", () => {
  it("explains a wrong username or password", () => {
    expect(loginErrorText({ message: "Invalid login credentials", status: 400 })).toMatch(/don't match/);
  });
  it("explains a network failure", () => {
    expect(loginErrorText({ message: "Failed to fetch", name: "AuthRetryableFetchError" })).toMatch(/Can't reach the paddock/);
  });
  it("never shows the raw message for anything else", () => {
    expect(loginErrorText({ message: "Database error granting user" })).toBe("Sign-in failed. Try again in a moment.");
  });
});
