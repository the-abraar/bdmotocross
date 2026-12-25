import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import SettingsPage from "@/app/settings/page";
import { purgeEdgeProfileCache } from "@/app/actions/purgeProfileCache";

const { router, db, auth, writes } = vi.hoisted(() => ({
  router: { push: vi.fn(), replace: vi.fn(), refresh: vi.fn() },
  db: {} as Record<string, { data: unknown; error: unknown }>,
  auth: { getUser: vi.fn(), signOut: vi.fn(), getSession: vi.fn(), updateUser: vi.fn() },
  writes: { update: vi.fn(), upsert: vi.fn() },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => router,
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/app/actions/purgeProfileCache", () => ({ purgeEdgeProfileCache: vi.fn() }));
vi.mock("@/utils/supabase/client", () => ({
  createClient: () => ({
    auth,
    rpc: async () => db.active,
    from: (table: string) => ({
      select: () => ({ eq: () => ({ single: async () => db[table], maybeSingle: async () => db[table] }) }),
      update: (row: unknown) => ({ eq: async () => writes.update(row) }),
      upsert: async (row: unknown) => writes.upsert(row),
    }),
  }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  db.active = { data: true, error: null };
  db.profiles = {
    data: { username: "shuvo_77", full_name: "Shuvo", racing_number: "77", bike_model: "KX250", bio: "Hi" },
    error: null,
  };
  db.profile_contacts = { data: null, error: null };
  auth.getUser.mockResolvedValue({ data: { user: { id: "u1" } }, error: null });
  auth.signOut.mockResolvedValue({ error: null });
  auth.getSession.mockResolvedValue({ data: { session: null } });
  auth.updateUser.mockResolvedValue({ error: null });
  writes.update.mockReturnValue({ error: null });
  writes.upsert.mockReturnValue({ error: null });
});

const setPassword = () => {
  fireEvent.change(screen.getByLabelText(/^new password/i), { target: { value: "new-secret-1" } });
  fireEvent.change(screen.getByLabelText(/confirm new password/i), { target: { value: "new-secret-1" } });
  fireEvent.submit(screen.getByLabelText(/^new password/i).closest("form")!);
};

describe("Settings", () => {
  it("still requires a new password when a rider who skipped it comes back", async () => {
    db.active = { data: false, error: null };
    render(<SettingsPage />);
    expect(await screen.findByText(/mandatory password change required/i)).toBeInTheDocument();
    setPassword();
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/feed"), { timeout: 2000 });
  });

  it("lets an active member change the password and stay on the page", async () => {
    render(<SettingsPage />);
    expect(await screen.findByRole("heading", { name: "Change Password" })).toBeInTheDocument();
    setPassword();
    expect(await screen.findByText("Password changed.")).toBeInTheDocument();
    expect(auth.updateUser).toHaveBeenCalledWith({ password: "new-secret-1" });
  });

  it("links to the member's public profile and signs out", async () => {
    render(<SettingsPage />);
    expect(await screen.findByRole("link", { name: /my public profile/i })).toHaveAttribute("href", "/u/shuvo_77");
    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/login"));
  });

  it("says so when signing out fails", async () => {
    auth.getSession.mockResolvedValue({ data: { session: {} } });
    render(<SettingsPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Sign out" }));
    expect(await screen.findByText(/couldn't sign you out/i)).toBeInTheDocument();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("rejects a badly formatted WhatsApp number before saving anything", async () => {
    render(<SettingsPage />);
    const whatsapp = await screen.findByLabelText(/^whatsapp number/i);
    fireEvent.change(whatsapp, { target: { value: "+88 (01712) 345678" } });
    fireEvent.submit(whatsapp.closest("form")!);
    expect(await screen.findByText(/check the whatsapp number/i)).toBeInTheDocument();
    expect(writes.update).not.toHaveBeenCalled();
  });

  it("refreshes the public page and hides database text when only the WhatsApp number fails", async () => {
    writes.upsert.mockReturnValue({ error: { message: "violates check constraint" } });
    render(<SettingsPage />);
    fireEvent.submit((await screen.findByLabelText(/^whatsapp number/i)).closest("form")!);
    expect(await screen.findByText(/profile is saved, but the whatsapp number is not/i)).toBeInTheDocument();
    expect(purgeEdgeProfileCache).toHaveBeenCalledWith("shuvo_77");
  });

  it.each(["profiles", "profile_contacts"])("offers a retry, not an empty form, when %s fails to load", async (table) => {
    const good = db[table];
    db[table] = { data: null, error: { message: "500" } };
    render(<SettingsPage />);
    const retry = await screen.findByRole("button", { name: "Try again" });
    expect(screen.queryByLabelText(/full name/i)).not.toBeInTheDocument();
    db[table] = good;
    fireEvent.click(retry);
    expect(await screen.findByLabelText(/full name/i)).toHaveValue("Shuvo");
  });

  it("keeps the form and the member signed in when the connection drops during a save", async () => {
    render(<SettingsPage />);
    const name = await screen.findByLabelText(/full name/i);
    auth.getUser.mockResolvedValue({ data: { user: null }, error: { status: 0 } });
    fireEvent.submit(name.closest("form")!);
    expect(await screen.findByText(/nothing was saved/i)).toBeInTheDocument();
    expect(router.push).not.toHaveBeenCalled();
  });
});
