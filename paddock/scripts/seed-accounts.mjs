// Creates the core roster accounts that don't exist yet. Usage: README.md, "Seed Accounts".
import { pathToFileURL } from "node:url";
import { createClient } from "@supabase/supabase-js";

export const ACCOUNTS = [
  {
    username: "abraar",
    fullName: "Abraar",
    role: "exec",
    profile: {
      secondary_role: "rider",
      racing_number: "#01",
      bike_model: "Hero XPulse 200 4V Pro",
      bio: "Software architect & moto-tech builder behind ThrottleIQ and BMCA digital platforms. Dual-sport trail & endurance rider on an XPulse 200 4V.",
    },
  },
  {
    username: "mr99",
    fullName: "Md. Mahabubur Rahman Hafiz",
    role: "exec",
    profile: {
      secondary_role: "pro_racer",
      racing_number: "MR99",
      bike_model: "Honda CRF450R",
      bio: "Director & Pro Track Champion at Bangladesh Motocross Club & Academy.",
    },
  },
  {
    username: "baundal_bulbul",
    fullName: "Salauddin Ahmed Bulbul",
    role: "mentor",
    profile: {
      racing_number: "#07",
      bike_model: "Yamaha YZ250F",
      bio: "Certified Enduro & Motocross Mentor (TWM Academy of Moto Adventure).",
    },
  },
  {
    username: "sharif_on_track",
    fullName: "Sharif ON Track",
    role: "pro_racer",
    profile: { racing_number: "#05", bike_model: "Kawasaki KX250", bio: "Pro Category Track Racer at BMCA." },
  },
  {
    username: "demo_cadet",
    fullName: "BMCA Academy Cadet",
    role: "cadet",
    profile: { racing_number: "#99C", bio: "Academy cadet rider in Stage 1 training." },
  },
];

/** Existing accounts are never touched, so a rerun can't put a shared password back on a live account. */
export async function seedAccounts(admin, password) {
  if (!password || password.length < 12) throw new Error("Set SEED_PASSWORD to at least 12 characters.");

  const { data: existing, error } = await admin
    .from("profiles")
    .select("username")
    .in("username", ACCOUNTS.map((a) => a.username));
  if (error) throw new Error(`Could not read profiles: ${error.message}`);
  const taken = new Set(existing.map((p) => p.username));

  const report = [];
  for (const { username, fullName, role, profile } of ACCOUNTS) {
    if (taken.has(username)) {
      report.push({ username, result: "exists, skipped" });
      continue;
    }
    const { data, error: createError } = await admin.auth.admin.createUser({
      email: `${username}@members.bdmotocross.com`,
      password,
      email_confirm: true,
      user_metadata: { username, full_name: fullName },
      app_metadata: { role },
    });
    if (createError) {
      report.push({ username, result: `failed: ${createError.message}`, failed: true });
      continue;
    }
    // The signup trigger made the row, with must_change_password on.
    const { error: profileError } = await admin.from("profiles").update(profile).eq("id", data.user.id);
    report.push(
      profileError
        ? { username, result: `created, profile not filled in: ${profileError.message}`, failed: true }
        : { username, result: "created" },
    );
  }
  return report;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key, SEED_PASSWORD } = process.env;
  try {
    if (!url || !key) throw new Error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required.");
    console.log(`Seeding ${new URL(url).host}`);
    const report = await seedAccounts(createClient(url, key, { auth: { persistSession: false } }), SEED_PASSWORD);
    for (const r of report) console.log(`${r.username}: ${r.result}`);
    if (report.some((r) => r.failed)) process.exitCode = 1;
  } catch (err) {
    console.error(err.message);
    process.exitCode = 1;
  }
}
