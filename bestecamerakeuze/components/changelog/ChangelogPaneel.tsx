"use client";

import dynamic from "next/dynamic";

/** Laadt de changelog pas bij gebruik, net als Instellingen en het prikbord. */
const Changelog = dynamic(() => import("@/components/changelog/Changelog"), {
  ssr: false,
  loading: () => <div className="laadvlak h-64 rounded-panel border border-line bg-surface" />,
});

export default function ChangelogPaneel({ ingelogd, magBewerken }: { ingelogd: boolean; magBewerken: boolean }) {
  return <Changelog ingelogd={ingelogd} magBewerken={magBewerken} />;
}
