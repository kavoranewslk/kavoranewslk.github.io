"use client";

import dynamic from "next/dynamic";

const StudioApp = dynamic(() => import("@/components/studio/StudioApp"), {
  ssr: false,
  loading: () => (
    <div className="boot" style={{ minHeight: "100vh", display: "grid", placeItems: "center" }}>
      <span className="spin" aria-label="Loading Kavora Studio" />
    </div>
  ),
});

export function StudioClient() {
  return <StudioApp />;
}
