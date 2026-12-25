"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import { StatusMessage } from "@/components/StatusMessage";

/** Always in Settings; `required` = still on the temporary password an executive handed out. */
export function PasswordForm({ required }: { required: boolean }) {
  const router = useRouter();
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [isError, setIsError] = useState(false);

  async function handlePasswordChange(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword.length < 8) {
      setIsError(true);
      setStatusMsg("Password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setIsError(true);
      setStatusMsg("Passwords do not match.");
      return;
    }

    setSaving(true);
    setStatusMsg("");
    setIsError(false);

    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setSaving(false);

    if (error) {
      setIsError(true);
      setStatusMsg(error.message);
      return;
    }

    if (required) {
      setStatusMsg("Password saved. Your account is active.");
      setTimeout(() => {
        router.push("/feed");
      }, 1200);
    } else {
      setStatusMsg("Password changed.");
      setNewPassword("");
      setConfirmPassword("");
    }
  }

  return (
    <div className={`bg-neutral-900 border rounded-2xl p-6 space-y-4 ${required ? "border-rose-800/60" : "border-neutral-800"}`}>
      {required ? (
        <>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" />
            <h2 className="text-lg font-bold text-rose-400 uppercase tracking-wide">
              Mandatory Password Change Required
            </h2>
          </div>
          <p className="text-neutral-300 text-sm">
            Set your own password to finish activating your account.
          </p>
        </>
      ) : (
        <h2 className="text-lg font-bold text-white uppercase tracking-wide">Change Password</h2>
      )}

      <form onSubmit={handlePasswordChange} className="space-y-4">
        <div>
          <label htmlFor="new-password" className="block text-xs uppercase font-semibold text-neutral-400 mb-1">
            New Password (min 8 chars)
          </label>
          <input
            id="new-password"
            name="new-password"
            type="password"
            autoComplete="new-password"
            required
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="••••••••"
            className="w-full px-4 py-2.5 bg-neutral-950 border border-neutral-800 rounded-lg text-white"
          />
        </div>

        <div>
          <label htmlFor="confirm-password" className="block text-xs uppercase font-semibold text-neutral-400 mb-1">
            Confirm New Password
          </label>
          <input
            id="confirm-password"
            name="confirm-password"
            type="password"
            autoComplete="new-password"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="••••••••"
            className="w-full px-4 py-2.5 bg-neutral-950 border border-neutral-800 rounded-lg text-white"
          />
        </div>

        <StatusMessage message={statusMsg} isError={isError} />

        <button
          type="submit"
          disabled={saving}
          className="w-full py-3 bg-rose-600 hover:bg-rose-500 font-bold uppercase rounded-lg transition-colors disabled:opacity-50"
        >
          {saving ? "Updating Password..." : required ? "Set Personal Password" : "Change Password"}
        </button>
      </form>
    </div>
  );
}
