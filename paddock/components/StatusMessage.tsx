import React from "react";

/**
 * Form feedback that screen readers announce (WCAG 4.1.3). Both live regions are always in the
 * DOM, because a region inserted together with its text is often not read out.
 */
export function StatusMessage({
  message,
  isError,
  className = "",
}: {
  message: string;
  isError: boolean;
  className?: string;
}) {
  const box = (tone: string) => (
    <div className={`p-4 rounded-xl text-sm font-semibold ${tone} ${className}`}>{message}</div>
  );
  return (
    <div>
      <div role="status">{message && !isError && box("bg-emerald-950/80 border border-emerald-800 text-emerald-300")}</div>
      <div role="alert">{message && isError && box("bg-rose-950/80 border border-rose-800 text-rose-300")}</div>
    </div>
  );
}
