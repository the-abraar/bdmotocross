import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import RosterForm from "@/app/admin/roster/RosterForm";

vi.mock("@/app/actions/provisionRider", () => ({ provisionRiderAccount: vi.fn() }));

describe("RosterForm", () => {
  it("never pre-fills a temporary password: this repo is public", () => {
    render(<RosterForm />);
    const input = screen.getByLabelText(/temporary password/i);
    expect(input).toHaveValue("");
    expect(input).toBeRequired();
  });
});
