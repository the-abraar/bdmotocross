import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import RosterForm from "@/app/admin/roster/RosterForm";
import { provisionRiderAccount } from "@/app/actions/provisionRider";

vi.mock("@/app/actions/provisionRider", () => ({ provisionRiderAccount: vi.fn() }));

describe("RosterForm", () => {
  it("never pre-fills a temporary password: this repo is public", () => {
    render(<RosterForm />);
    const input = screen.getByLabelText(/temporary password/i);
    expect(input).toHaveValue("");
    expect(input).toBeRequired();
  });

  it("keeps what was typed and shows the reason on failure, and clears only on success", async () => {
    render(<RosterForm />);
    const username = screen.getByLabelText(/username/i);
    const role = screen.getByLabelText(/club role/i);
    fireEvent.change(username, { target: { value: "shuvo 77" } });
    fireEvent.change(role, { target: { value: "cadet" } });

    vi.mocked(provisionRiderAccount).mockResolvedValueOnce({ ok: false, error: "Invalid username." });
    fireEvent.submit(username.closest("form")!);
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Invalid username."));
    expect(username).toHaveValue("shuvo 77");
    expect(role).toHaveValue("cadet");

    vi.mocked(provisionRiderAccount).mockResolvedValueOnce({ ok: true, username: "shuvo_77", tempPassword: "x" });
    fireEvent.submit(username.closest("form")!);
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("@shuvo_77"));
    expect(username).toHaveValue("");
  });
});
