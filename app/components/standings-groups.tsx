"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { seasonLabel } from "@/lib/competition-catalog";
import { SiteSelect } from "./site-select";

type Props = {
  groups: { label: string; cards: ReactNode }[];
  season: number;
  seasons: number[];
};

export function StandingsGroups({ groups, season, seasons }: Props) {
  const [selected, setSelected] = useState<string>();
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const current = groups.find((group) => group.label === selected) ?? groups[0];

  return (
    <>
      <div className="standings-toolbar">
        {groups.length > 1 && (
          <div className="standings-group-switch" role="group" aria-label="Standings category">
            {groups.map(({ label }) => (
              <button
                key={label}
                type="button"
                onClick={() => {
                  if (current?.label !== label) setSelected(label);
                }}
                aria-pressed={current?.label === label}
                aria-controls="division-tables"
              >
                {label}
              </button>
            ))}
          </div>
        )}

        <SiteSelect
          className="standings-season-picker"
          label="Season"
          value={String(season)}
          options={seasons.map((year) => ({ value: String(year), label: seasonLabel(year) }))}
          onChange={(year) => startTransition(() => router.push(`/?season=${encodeURIComponent(year)}#championships`, { scroll: false }))}
        />
      </div>
      <div
        key={current?.label}
        id="division-tables"
        className="division-tables"
        data-animated={selected !== undefined}
        aria-busy={pending}
        aria-label={current ? `${current.label} standings` : undefined}
      >
        {current?.cards ?? <p className="message">No standings are recorded for this season.</p>}
      </div>
    </>
  );
}
