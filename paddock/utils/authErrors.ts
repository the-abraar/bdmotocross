/** Raw Supabase auth errors ("Invalid login credentials", "Failed to fetch") mean nothing to members. */
export function loginErrorText(error: { message: string; name?: string; status?: number }) {
  if (/invalid login credentials/i.test(error.message)) {
    return "That username and password don't match. Check both and try again.";
  }
  if (error.name === "AuthRetryableFetchError" || /failed to fetch|network/i.test(error.message)) {
    return "Can't reach the paddock. Check your connection and try again.";
  }
  return "Sign-in failed. Try again in a moment.";
}

/** After getUser() finds no user: true if there is no session, false if the auth server couldn't be reached. */
export function isSignedOut(error: { status?: number } | null) {
  const status = error?.status ?? 0;
  return !error || (status >= 400 && status < 500 && status !== 429);
}
