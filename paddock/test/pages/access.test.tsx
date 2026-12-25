import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import FeedPage from "@/app/feed/page";
import LoginPage from "@/app/login/page";
import ProfilePage from "@/app/u/[username]/page";

const { getUser, profile, notFound } = vi.hoisted(() => ({
  getUser: vi.fn(),
  profile: vi.fn(),
  notFound: vi.fn(() => {
    throw new Error("NOT_FOUND");
  }),
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }), notFound }));
vi.mock("@/utils/supabase/client", () => {
  const channel = { on: () => channel, subscribe: () => channel };
  return {
    createClient: () => ({
      auth: { getUser },
      channel: () => channel,
      removeChannel: () => {},
      from: (table: string) => ({
        select: () => ({
          eq: () => ({ single: async () => ({ data: { role: "rider" } }) }),
          order: () => ({ limit: async () => ({ data: table === "posts" ? [] : null, error: null }) }),
        }),
      }),
    }),
  };
});
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({ from: () => ({ select: () => ({ eq: () => ({ maybeSingle: profile }) }) }) }),
}));

beforeEach(() => vi.clearAllMocks());

describe("Feed header", () => {
  it("offers guests Sign in and a way home, and promises no posting", async () => {
    getUser.mockResolvedValue({ data: { user: null }, error: { status: 400 } });
    render(<FeedPage />);
    expect(await screen.findByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
    expect(screen.getByRole("link", { name: /paddock feed/i })).toHaveAttribute("href", "/");
    expect(await screen.findByText("No track updates yet.")).toBeInTheDocument();
  });

  it("offers members Settings", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "u1" } }, error: null });
    render(<FeedPage />);
    await screen.findByText("No track updates yet.");
    expect(screen.getByRole("link", { name: "Settings" })).toHaveAttribute("href", "/settings");
  });
});

describe("Login page", () => {
  it("tells people without a working password whom to ask", () => {
    render(<LoginPage />);
    expect(screen.getByRole("link", { name: /message the club/i }).getAttribute("href")).toMatch(
      /^https:\/\/wa\.me\/8801975376114\?/
    );
    expect(screen.getByRole("link", { name: /bdmotocross\.com/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/username/i)).toHaveAttribute("placeholder", "e.g. mr99");
  });
});

describe("Profile page", () => {
  const open = () => ProfilePage({ params: Promise.resolve({ username: "mr99" }) });

  it("is a 404 only when the rider does not exist", async () => {
    profile.mockResolvedValue({ data: null, error: null });
    await expect(open()).rejects.toThrow("NOT_FOUND");
  });

  it("throws on a database failure, so no 404 is cached", async () => {
    profile.mockResolvedValue({ data: null, error: new Error("db down") });
    await expect(open()).rejects.toThrow("db down");
    expect(notFound).not.toHaveBeenCalled();
  });
});
