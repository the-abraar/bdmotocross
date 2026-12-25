import { describe, it, expect } from "vitest";
import { isSignedOut, loginErrorText } from "@/utils/authErrors";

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

describe("isSignedOut", () => {
  it("does not mistake an unreachable server for a missing session", () => {
    expect(isSignedOut(null)).toBe(true);
    expect(isSignedOut({ status: 403 })).toBe(true);
    expect(isSignedOut({ status: 0 })).toBe(false);
    expect(isSignedOut({ status: 503 })).toBe(false);
  });
});
