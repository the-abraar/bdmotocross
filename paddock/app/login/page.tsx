"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import { resolveUserEmail } from "@/utils/validation";
import { loginErrorText } from "@/utils/authErrors";
import { CLUB_WHATSAPP } from "@/components/MentorContactButton";

export default function LoginPage() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setErrorMsg("");

    const supabase = createClient();
    const email = resolveUserEmail(identifier);

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      setErrorMsg(loginErrorText(error));
      setLoading(false);
      return;
    }

    // Active = temporary password already changed (must_change_password is hidden from API roles).
    const { data: active } = await supabase.rpc("is_active_member", { user_id: data.user.id });

    if (active === false) {
      router.push("/settings?forceReset=true");
    } else {
      router.push("/feed");
    }
  }

  return (
    <div className="min-h-screen bg-black text-white flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-neutral-900 border border-neutral-800 rounded-2xl p-8 shadow-2xl">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-black italic tracking-wider text-rose-600">BMCA PADDOCK</h1>
          <p className="text-neutral-400 text-sm mt-1">Members only. Sign in with your club username.</p>
        </div>

        <div role="alert">
          {errorMsg && (
            <div className="mb-6 p-3 bg-rose-950/80 border border-rose-800 text-rose-300 text-sm rounded-lg">
              {errorMsg}
            </div>
          )}
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label htmlFor="identifier" className="block text-xs font-semibold uppercase tracking-wider text-neutral-400 mb-1">
              Username or Email
            </label>
            <input
              id="identifier"
              name="identifier"
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="e.g. mr99"
              className="w-full px-4 py-2.5 bg-neutral-950 border border-neutral-800 rounded-lg text-white focus:outline-none focus:border-rose-600"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-xs font-semibold uppercase tracking-wider text-neutral-400 mb-1">
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-4 py-2.5 bg-neutral-950 border border-neutral-800 rounded-lg text-white focus:outline-none focus:border-rose-600"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-rose-600 hover:bg-rose-500 font-bold uppercase tracking-wider rounded-lg transition-colors disabled:opacity-50 mt-2"
          >
            {loading ? "Authenticating..." : "Enter Paddock"}
          </button>
        </form>

        <div className="mt-6 space-y-3 text-center text-sm text-neutral-400">
          <p>
            Forgot your password, or want to join?{" "}
            <a
              href={`https://wa.me/${CLUB_WHATSAPP.slice(1)}?text=${encodeURIComponent("Hello BMCA, I need help with a Paddock account.")}`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-white underline"
            >
              Message the club on WhatsApp
            </a>
          </p>
          <p>
            <a href="https://bdmotocross.com" className="underline hover:text-white">
              Back to bdmotocross.com
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}
