"use client";

import { useState } from "react";
import { provisionRiderAccount } from "@/app/actions/provisionRider";
import { StatusMessage } from "@/components/StatusMessage";

export default function RosterForm() {
  const [statusMsg, setStatusMsg] = useState("");
  const [isError, setIsError] = useState(false);
  const [loading, setLoading] = useState(false);

  // onSubmit, not action={}: React empties the form after an action, even a failed one.
  async function handleProvision(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setLoading(true);
    setStatusMsg("");
    setIsError(false);

    try {
      const res = await provisionRiderAccount(new FormData(form));
      if (!res.ok) {
        setIsError(true);
        setStatusMsg(res.error);
        return;
      }
      form.reset();
      setStatusMsg(`Rider @${res.username} provisioned! Temp Pass: ${res.tempPassword}`);
    } catch {
      setIsError(true);
      setStatusMsg("Couldn't reach the paddock. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-black text-white p-6">
      <div className="max-w-xl mx-auto bg-neutral-900 border border-neutral-800 rounded-2xl p-6">
        <h1 className="text-2xl font-black italic tracking-wide text-rose-600 mb-2">
          TRACKSIDE RIDER PROVISIONING
        </h1>
        <p className="text-sm text-neutral-400 mb-6">
          Executive authority: Instant mobile account issuance.
        </p>

        <StatusMessage message={statusMsg} isError={isError} className="mb-6" />

        <form onSubmit={handleProvision} className="space-y-4">
          <div>
            <label htmlFor="roster-username" className="block text-xs uppercase font-semibold text-neutral-400 mb-1">
              Username: lowercase letters, numbers and _
            </label>
            <input
              id="roster-username"
              name="username"
              type="text"
              required
              placeholder="e.g. shuvo_77"
              className="w-full px-4 py-2.5 bg-neutral-950 border border-neutral-800 rounded-lg text-white"
            />
          </div>

          <div>
            <label htmlFor="roster-full-name" className="block text-xs uppercase font-semibold text-neutral-400 mb-1">
              Full Name
            </label>
            <input
              id="roster-full-name"
              name="fullName"
              type="text"
              required
              placeholder="e.g. Shuvo Chowdhury"
              className="w-full px-4 py-2.5 bg-neutral-950 border border-neutral-800 rounded-lg text-white"
            />
          </div>

          <div>
            <label htmlFor="roster-role" className="block text-xs uppercase font-semibold text-neutral-400 mb-1">
              Club Role
            </label>
            <select
              id="roster-role"
              name="role"
              defaultValue="rider"
              className="w-full px-4 py-2.5 bg-neutral-950 border border-neutral-800 rounded-lg text-white"
            >
              <option value="cadet">Cadet (Academy Student)</option>
              <option value="rider">Rider (Club Member)</option>
              <option value="pro_racer">Pro Category Racer</option>
              <option value="mentor">Mentor / Track Coach</option>
              <option value="exec">Executive / Track Marshal</option>
            </select>
          </div>

          <div>
            <label htmlFor="roster-temp-password" className="block text-xs uppercase font-semibold text-neutral-400 mb-1">
              Temporary Password
            </label>
            <input
              id="roster-temp-password"
              name="tempPassword"
              type="text"
              required
              minLength={8}
              autoComplete="off"
              placeholder="At least 8 characters, new for each rider"
              className="w-full px-4 py-2.5 bg-neutral-950 border border-neutral-800 rounded-lg text-white"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-rose-600 hover:bg-rose-500 font-bold uppercase rounded-lg transition-colors disabled:opacity-50 mt-4"
          >
            {loading ? "Issuing Credentials..." : "Issue Credentials"}
          </button>
        </form>
      </div>
    </div>
  );
}
