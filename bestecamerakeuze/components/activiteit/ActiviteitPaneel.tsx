"use client";

import dynamic from "next/dynamic";

/** Laadt Activiteit pas bij gebruik, net als de Changelog en Instellingen. Alleen voor de eigenaar. */
const Activiteit = dynamic(() => import("@/components/activiteit/Activiteit"), {
  ssr: false,
  loading: () => <div className="laadvlak h-64 rounded-panel border border-line bg-surface" />,
});

export default function ActiviteitPaneel() {
  return <Activiteit />;
}
