import { notFound } from "next/navigation";
import { MatchupClient } from "@/components/MatchupClient";
import { MY_TEAM_RIOT_IDS, MY_TEAM_SLUG } from "@/config/my-team";
import type { RoleKey } from "@/lib/types/team";
import { analyzeMatchup } from "@/lib/matchup/analyze";
import { loadNotes, teamNoteKey } from "@/lib/notes";
import { resolveTeamRosterIds } from "@/lib/riot-id";
import { fetchTeamPlayerStats } from "@/lib/riot/aggregate";
import { hasTeamScan, loadTeamScan } from "@/lib/riot/team-scan";
import { getAllTeams, getTeamBySlug } from "@/lib/teams";

export default async function MatchupPage({
  searchParams,
}: {
  searchParams: Promise<{ opponent?: string }>;
}) {
  const { opponent: opponentSlug } = await searchParams;
  if (!opponentSlug) {
    return (
      <p className="text-muted">
        Sélectionne une équipe adverse depuis la recherche ou une fiche équipe.
      </p>
    );
  }

  const teams = getAllTeams();
  const ourTeam = getTeamBySlug(teams, MY_TEAM_SLUG);
  const opponent = getTeamBySlug(teams, opponentSlug);
  if (!ourTeam || !opponent) notFound();

  const notes = await loadNotes();
  const manualNotes = notes.teams[teamNoteKey(opponent.slug)] ?? "";

  const ourEntries = resolveTeamRosterIds(ourTeam).map((e) => ({
    ...e,
    riotId: e.riotId ?? MY_TEAM_RIOT_IDS[e.role as RoleKey] ?? null,
  }));

  const opponentEntries = resolveTeamRosterIds(opponent);

  let ourStats: Awaited<ReturnType<typeof fetchTeamPlayerStats>> = [];
  let opponentStats: Awaited<ReturnType<typeof fetchTeamPlayerStats>> = [];

  try {
    [ourStats, opponentStats] = await Promise.all([
      fetchTeamPlayerStats(ourTeam, ourEntries),
      fetchTeamPlayerStats(opponent, opponentEntries),
    ]);
  } catch {
    /* stats optional on first load */
  }

  const opponentScan = loadTeamScan(opponent.slug);
  const scanHint =
    hasTeamScan(opponent.slug) && opponentScan?.scannedAt
      ? opponentScan.scannedAt
      : null;

  const report = analyzeMatchup(
    ourTeam,
    opponent,
    ourStats,
    opponentStats,
    manualNotes,
  );

  return (
    <MatchupClient
      ourTeam={ourTeam}
      opponent={opponent}
      initialReport={report}
      initialOurStats={ourStats}
      initialOpponentStats={opponentStats}
      opponentScannedAt={scanHint}
    />
  );
}
