import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { isExec } from "@/utils/roles";
import RosterForm from "./RosterForm";

// Non-execs never see the form; provisionRiderAccount still enforces this on submit.
export default async function AdminRosterPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await supabase
    .from("profiles")
    .select("role, secondary_role")
    .eq("id", user.id)
    .single();
  if (!isExec(profile)) redirect("/feed");
  return <RosterForm />;
}
