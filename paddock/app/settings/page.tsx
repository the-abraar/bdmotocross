"use client";

import { useEffect, useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import { purgeEdgeProfileCache } from "@/app/actions/purgeProfileCache";
import { StatusMessage } from "@/components/StatusMessage";
import { isSignedOut } from "@/utils/authErrors";
import { WHATSAPP_REGEX } from "@/utils/validation";
import { PasswordForm } from "./PasswordForm";

function SettingsForm() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [mustChangePassword, setMustChangePassword] = useState(
    searchParams.get("forceReset") === "true"
  );

  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [signOutFailed, setSignOutFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [isError, setIsError] = useState(false);

  // Form states
  const [username, setUsername] = useState("");
  const [fullName, setFullName] = useState("");
  const [racingNumber, setRacingNumber] = useState("");
  const [bikeModel, setBikeModel] = useState("");
  const [bio, setBio] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [whatsappPublic, setWhatsappPublic] = useState(false);

  useEffect(() => {
    const supabase = createClient();

    async function loadProfile() {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (!user) {
        if (isSignedOut(userError)) {
          router.push("/login");
        } else {
          setLoadFailed(true);
          setLoading(false);
        }
        return;
      }

      const [{ data: active }, { data: profile, error: profileError }, { data: contact, error: contactError }] =
        await Promise.all([
          supabase.rpc("is_active_member", { user_id: user.id }),
          supabase
            .from("profiles")
            .select("username, full_name, racing_number, bike_model, bio")
            .eq("id", user.id)
            .single(),
          supabase
            .from("profile_contacts")
            .select("whatsapp_number, whatsapp_public")
            .eq("profile_id", user.id)
            .maybeSingle(),
        ]);

      // null = the check itself failed: keep what the login page said.
      if (active !== null) setMustChangePassword(!active);

      // An empty form here would overwrite the real profile on save.
      if (profileError || contactError) {
        setLoadFailed(true);
        setLoading(false);
        return;
      }

      setUsername(profile.username || "");
      setFullName(profile.full_name || "");
      setRacingNumber(profile.racing_number || "");
      setBikeModel(profile.bike_model || "");
      setBio(profile.bio || "");
      setWhatsappNumber(contact?.whatsapp_number || "");
      setWhatsappPublic(contact?.whatsapp_public ?? false);
      setLoading(false);
    }

    loadProfile();
  }, [router, attempt]);

  async function handleSignOut() {
    const supabase = createClient();
    // "local" ends the session on this device even when it is offline.
    await supabase.auth.signOut({ scope: "local" });
    const { data: { session } } = await supabase.auth.getSession();
    if (session) {
      setSignOutFailed(true);
      return;
    }
    router.replace("/login");
    router.refresh(); // drops this member's pages from the client cache
  }

  async function handleProfileSave(e: React.FormEvent) {
    e.preventDefault();
    const whatsapp = whatsappNumber.trim();
    if (whatsapp && !WHATSAPP_REGEX.test(whatsapp)) {
      setIsError(true);
      setStatusMsg(
        "Check the WhatsApp number: use only digits, spaces and dashes, with an optional + at the start. Example: +8801712345678."
      );
      return;
    }

    setSaving(true);
    setStatusMsg("");
    setIsError(false);

    const supabase = createClient();
    const { data: { user }, error: userError } = await supabase.auth.getUser();

    if (!user) {
      if (isSignedOut(userError)) {
        router.push("/login");
        return;
      }
      setIsError(true);
      setStatusMsg("Can't reach the paddock, so nothing was saved. Check your connection and try again.");
      setSaving(false);
      return;
    }

    const { error } = await supabase
      .from("profiles")
      .update({
        full_name: fullName,
        racing_number: racingNumber || null,
        bike_model: bikeModel || null,
        bio,
      })
      .eq("id", user.id);

    // The number lives in profile_contacts: RLS shows it only to its owner unless they opt in.
    const { error: contactError } = error
      ? { error: null }
      : await supabase.from("profile_contacts").upsert({
          profile_id: user.id,
          whatsapp_number: whatsapp || null,
          whatsapp_public: whatsappPublic && whatsapp !== "",
          updated_at: new Date().toISOString(),
        });

    if (error) {
      setIsError(true);
      setStatusMsg("Couldn't save your profile. Check your connection and try again.");
      setSaving(false);
      return;
    }

    // Purge edge cache for this profile, even if only the WhatsApp number failed to save
    let purged = true;
    try {
      await purgeEdgeProfileCache(username);
    } catch {
      purged = false;
    }

    if (contactError) {
      setIsError(true);
      setStatusMsg("Your profile is saved, but the WhatsApp number is not. Try again.");
    } else {
      setStatusMsg(`Profile saved. Your public page updates within ${purged ? "a minute" : "an hour"}.`);
    }
    setSaving(false);
  }

  if (loading) {
    return <div className="text-center py-16 text-neutral-400">Loading settings...</div>;
  }

  return (
    <div className="max-w-xl mx-auto space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-black italic tracking-wider text-rose-600">
            MEMBER SETTINGS
          </h1>
          <p className="text-neutral-400 text-sm mt-1">
            Manage your BMCA identity and track machine specifications.
          </p>
          {username && (
            <Link href={`/u/${username}`} className="inline-block mt-2 text-sm font-semibold underline">
              View my public profile
            </Link>
          )}
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          className="px-4 py-2 text-sm bg-neutral-800 hover:bg-neutral-700 rounded-lg transition-colors font-semibold"
        >
          Sign out
        </button>
      </div>

      <StatusMessage
        message={signOutFailed ? "Couldn't sign you out. Try again before you hand over this phone." : ""}
        isError
      />

      {mustChangePassword && <PasswordForm required />}

      {/* Profile Details Form */}
      <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6">
        <h2 className="text-lg font-bold text-white mb-4 uppercase tracking-wide">
          Rider Profile Details
        </h2>

        {loadFailed ? (
          <div role="alert" className="space-y-4">
            <p className="text-neutral-300 text-sm">Couldn&apos;t load your profile. Try again.</p>
            <button
              type="button"
              onClick={() => {
                setLoadFailed(false);
                setLoading(true);
                setAttempt(attempt + 1);
              }}
              className="w-full py-3 bg-neutral-800 hover:bg-neutral-700 font-bold uppercase rounded-lg transition-colors"
            >
              Try again
            </button>
          </div>
        ) : (
          <form onSubmit={handleProfileSave} className="space-y-4">
            <div>
              <label htmlFor="username" className="block text-xs uppercase font-semibold text-neutral-400 mb-1">
                Username (can&apos;t be changed)
              </label>
              <input
                id="username"
                type="text"
                disabled
                value={username}
                className="w-full px-4 py-2.5 bg-neutral-950/60 border border-neutral-800 rounded-lg text-neutral-400 cursor-not-allowed"
              />
            </div>

            <div>
              <label htmlFor="full-name" className="block text-xs uppercase font-semibold text-neutral-400 mb-1">
                Full Name
              </label>
              <input
                id="full-name"
                type="text"
                maxLength={100}
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-4 py-2.5 bg-neutral-950 border border-neutral-800 rounded-lg text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="racing-number" className="block text-xs uppercase font-semibold text-neutral-400 mb-1">
                  Racing Number
                </label>
                <input
                  id="racing-number"
                  type="text"
                  maxLength={10}
                  placeholder="e.g. 99"
                  value={racingNumber}
                  onChange={(e) => setRacingNumber(e.target.value)}
                  className="w-full px-4 py-2.5 bg-neutral-950 border border-neutral-800 rounded-lg text-white"
                />
              </div>
              <div>
                <label htmlFor="whatsapp" className="block text-xs uppercase font-semibold text-neutral-400 mb-1">
                  WhatsApp number
                </label>
                <input
                  id="whatsapp"
                  type="text"
                  maxLength={20}
                  placeholder="+8801XXXXXXXXX"
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                  className="w-full px-4 py-2.5 bg-neutral-950 border border-neutral-800 rounded-lg text-white"
                />
                <label className="mt-2 flex items-center gap-2 text-xs text-neutral-400">
                  <input
                    type="checkbox"
                    checked={whatsappPublic}
                    onChange={(e) => setWhatsappPublic(e.target.checked)}
                  />
                  Show my WhatsApp number on my public profile
                </label>
              </div>
            </div>

            <div>
              <label htmlFor="bike-model" className="block text-xs uppercase font-semibold text-neutral-400 mb-1">
                Track Machine / Bike Model
              </label>
              <input
                id="bike-model"
                type="text"
                maxLength={100}
                placeholder="e.g. 2024 KTM 250 SX-F"
                value={bikeModel}
                onChange={(e) => setBikeModel(e.target.value)}
                className="w-full px-4 py-2.5 bg-neutral-950 border border-neutral-800 rounded-lg text-white"
              />
            </div>

            <div>
              <label htmlFor="bio" className="block text-xs uppercase font-semibold text-neutral-400 mb-1">
                Bio / Race Highlights
              </label>
              <textarea
                id="bio"
                rows={3}
                placeholder="Tell fans and scouts about your track journey..."
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full px-4 py-2.5 bg-neutral-950 border border-neutral-800 rounded-lg text-white"
              />
            </div>

            <StatusMessage message={statusMsg} isError={isError} />

            <button
              type="submit"
              disabled={saving}
              className="w-full py-3 bg-neutral-800 hover:bg-neutral-700 font-bold uppercase rounded-lg transition-colors disabled:opacity-50 mt-2"
            >
              {saving ? "Saving Changes..." : "Save Profile Details"}
            </button>
          </form>
        )}
      </div>

      {!mustChangePassword && <PasswordForm required={false} />}
    </div>
  );
}

export default function SettingsPage() {
  return (
    <div className="min-h-screen bg-black text-white p-4 md:p-8">
      <Suspense fallback={<div className="text-center py-16 text-neutral-400">Loading settings...</div>}>
        <SettingsForm />
      </Suspense>
    </div>
  );
}
