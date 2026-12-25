"use server";

import { createClient } from "@/utils/supabase/server";
import { supabaseAdmin } from "@/utils/supabase/admin";
import { validateUsername } from "@/utils/validation";
import { isExec } from "@/utils/roles";
import { revalidatePath } from "next/cache";

const ROLES = ["exec", "mentor", "pro_racer", "cadet", "rider"];

type ProvisionResult =
  | { ok: true; username: string; tempPassword: string }
  | { ok: false; error: string };

// Expected failures are returned, not thrown: production builds hide the message of a thrown error.
export async function provisionRiderAccount(formData: FormData): Promise<ProvisionResult> {
  // 1. Authenticate caller session & enforce executive authority
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "You are signed out. Sign in again to add riders." };

  const { data: caller } = await supabase
    .from("profiles")
    .select("role, secondary_role")
    .eq("id", user.id)
    .single();

  if (!isExec(caller)) {
    return { ok: false, error: "Only club executives can add riders." };
  }

  // 2. Validate and sanitize inputs
  const rawUsername = String(formData.get("username") ?? "").toLowerCase().trim();
  if (!validateUsername(rawUsername)) {
    return { ok: false, error: "Invalid username. Use 3-32 lowercase letters, numbers, or underscores." };
  }

  const fullName = (formData.get("fullName") as string)?.trim() || "BMCA Member";
  const role = String(formData.get("role") || "rider");
  if (!ROLES.includes(role)) return { ok: false, error: "Invalid role." };
  const tempPassword = formData.get("tempPassword") as string;
  if (!tempPassword || tempPassword.length < 8) {
    return { ok: false, error: "Temporary password must be at least 8 characters." };
  }

  const email = `${rawUsername}@members.bdmotocross.com`;

  // 3. Create auth user with service_role privileges
  const { error: authError } = await supabaseAdmin.auth.admin.createUser({
    email,
    password: tempPassword,
    email_confirm: true,
    user_metadata: { username: rawUsername, full_name: fullName },
    app_metadata: { role }, // server-only; user_metadata is client-writable
  });

  if (authError) {
    if (authError.code === "email_exists") {
      return { ok: false, error: `Username @${rawUsername} is already taken. Choose another one.` };
    }
    if (authError.code === "weak_password") {
      return { ok: false, error: "That temporary password is too easy to guess. Use a longer one." };
    }
    console.error("createUser failed:", authError.code, authError.message);
    return { ok: false, error: "Couldn't create the account. Try again in a moment." };
  }

  revalidatePath("/admin/roster");
  // A visit before the account existed left a cached 404 on this address.
  revalidatePath(`/u/${rawUsername}`);
  return { ok: true, username: rawUsername, tempPassword };
}
