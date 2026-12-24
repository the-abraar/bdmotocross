// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, it, expect, vi } from "vitest";
import { ACCOUNTS, seedAccounts } from "@/scripts/seed-accounts.mjs";

const PASSWORD = "only-for-this-test";

function fakeAdmin(existing: string[]) {
  const createUser = vi.fn(async ({ email }: { email: string }) => ({ data: { user: { id: email } }, error: null }));
  const update = vi.fn(() => ({ eq: vi.fn(async () => ({ error: null })) }));
  const from = () => ({
    select: () => ({ in: async () => ({ data: existing.map((username) => ({ username })), error: null }) }),
    update,
  });
  return { admin: { from, auth: { admin: { createUser } } }, createUser, update };
}

describe("seedAccounts", () => {
  it("refuses a missing or short password before touching the database", async () => {
    const { admin, createUser } = fakeAdmin([]);
    await expect(seedAccounts(admin, undefined)).rejects.toThrow(/SEED_PASSWORD/);
    await expect(seedAccounts(admin, "short")).rejects.toThrow(/SEED_PASSWORD/);
    expect(createUser).not.toHaveBeenCalled();
  });

  it("creates only missing accounts and never puts the password in the report", async () => {
    const { admin, createUser, update } = fakeAdmin(["abraar", "mr99"]);
    const report = await seedAccounts(admin, PASSWORD);
    expect(createUser).toHaveBeenCalledTimes(ACCOUNTS.length - 2);
    expect(update).toHaveBeenCalledTimes(ACCOUNTS.length - 2);
    expect(createUser.mock.calls.map(([u]) => u.email)).not.toContain("mr99@members.bdmotocross.com");
    expect(JSON.stringify(report)).not.toContain(PASSWORD);
  });
});

it("seed SQL holds no literal password", () => {
  for (const file of ["seed_demo_accounts.sql", "seed_abraar_profile.sql"]) {
    const sql = readFileSync(new URL(`../../supabase/${file}`, import.meta.url), "utf8");
    expect(sql).toContain("crypt(current_setting('bmca.seed_password')");
    expect(sql).not.toMatch(/crypt\(\s*'/);
  }
});
