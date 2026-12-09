import type { Metadata } from "next";
import { MatchArchive } from "@/app/components/match-archive";

const floridaCalendarDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit",
});

function matchView({ view, played }: Awaited<PageProps<"/matches">["searchParams"]>) {
  return view === "fixtures" || played === "false" ? "fixtures" : "results";
}

export async function generateMetadata({ searchParams }: PageProps<"/matches">): Promise<Metadata> {
  const view = matchView(await searchParams);
  return { title: `${view === "fixtures" ? "Fixtures" : "Match archive"} | Florida Rugby History` };
}

export default async function MatchesPage({ searchParams }: PageProps<"/matches">) {
  const filters = await searchParams;
  const championship = typeof filters.championship === "string" && /^\d{1,9}$/.test(filters.championship) ? filters.championship : "";
  const view = matchView(filters);
  const dateFrom = view === "fixtures" && filters.upcoming === "true" ? floridaCalendarDate.format(new Date()) : "";
  return <MatchArchive key={`${championship}:${view}:${dateFrom}`} initialChampionship={championship} initialDateFrom={dateFrom} view={view} />;
}
