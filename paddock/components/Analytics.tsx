"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

declare global {
  interface Window {
    goatcounter?: { count?: (vars: { path: string }) => void };
  }
}

// count.js only sees the first page load, so App Router navigations are counted here (path only, no query string).
export function Analytics() {
  const pathname = usePathname();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (ready) window.goatcounter?.count?.({ path: pathname });
  }, [ready, pathname]);

  if (process.env.NODE_ENV !== "production") return null;
  return (
    <Script
      src="https://gc.zgo.at/count.js"
      data-goatcounter="https://bdmx-paddock.goatcounter.com/count"
      data-goatcounter-settings='{"no_onload":true}'
      onReady={() => setReady(true)}
    />
  );
}
