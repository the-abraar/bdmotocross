/** Executive authority: an exec role, primary or secondary. */
export const isExec = (p?: { role?: string | null; secondary_role?: string | null } | null) =>
  p?.role === "exec" || p?.secondary_role === "exec";
