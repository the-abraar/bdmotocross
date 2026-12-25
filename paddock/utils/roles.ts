/** Executive authority: an exec role, primary or secondary. */
export const isExec = (p?: { role?: string | null; secondary_role?: string | null } | null) =>
  p?.role === "exec" || p?.secondary_role === "exec";

/** Coaches: only they are offered for coaching sessions. */
export const isMentor = (p: { role?: string | null; secondary_role?: string | null }) =>
  p.role === "mentor" || p.secondary_role === "mentor";
