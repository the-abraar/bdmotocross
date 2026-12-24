import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { StatusMessage } from "@/components/StatusMessage";

describe("StatusMessage", () => {
  it("keeps both live regions in the DOM when there is no message", () => {
    render(<StatusMessage message="" isError={false} />);
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    expect(screen.getByRole("alert")).toBeEmptyDOMElement();
  });

  it("puts success in the status region and errors in the alert region", () => {
    const { rerender } = render(<StatusMessage message="Profile saved." isError={false} />);
    expect(screen.getByRole("status")).toHaveTextContent("Profile saved.");
    expect(screen.getByRole("alert")).toBeEmptyDOMElement();

    rerender(<StatusMessage message="Only club executives can add riders." isError />);
    expect(screen.getByRole("alert")).toHaveTextContent("Only club executives can add riders.");
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });
});
