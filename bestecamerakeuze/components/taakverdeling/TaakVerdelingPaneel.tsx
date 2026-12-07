"use client";

import dynamic from "next/dynamic";

/** Laadt de taken verdeling pas bij gebruik, net als de changelog. */
const TaakVerdeling = dynamic(() => import("@/components/taakverdeling/TaakVerdeling"), {
  ssr: false,
  loading: () => <div className="laadvlak h-64 rounded-panel border border-line bg-surface" />,
});

export default function TaakVerdelingPaneel({ magBewerken }: { magBewerken: boolean }) {
  return <TaakVerdeling magBewerken={magBewerken} />;
}
