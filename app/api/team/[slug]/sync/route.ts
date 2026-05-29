import { NextResponse } from "next/server";
import { MY_TEAM_RIOT_IDS, MY_TEAM_SLUG } from "@/config/my-team";
import { analyzeMatchup } from "@/lib/matchup/analyze";
import { loadNotes, teamNoteKey } from "@/lib/notes";
import { resolveTeamRosterIds } from "@/lib/riot-id";
import { fetchTeamPlayerStats } from "@/lib/riot/aggregate";
import { hasTeamScan } from "@/lib/riot/team-scan";
import type { RoleKey } from "@/lib/types/team";
import { getAllTeams, getTeamBySlug } from "@/lib/teams";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const forceLive = new URL(request.url).searchParams.get("force") === "1";

  if (forceLive && !process.env.RIOT_API_KEY) {
    return NextResponse.json(
      { error: "RIOT_API_KEY is not configured" },
      { status: 503 },
    );
  }

  const teams = getAllTeams();
  const ourTeam = getTeamBySlug(teams, MY_TEAM_SLUG);
  const opponent = getTeamBySlug(teams, slug);

  if (!ourTeam || !opponent) {
    return NextResponse.json({ error: "Team not found" }, { status: 404 });
  }

  const notes = await loadNotes();
  const manualNotes = notes.teams[teamNoteKey(opponent.slug)] ?? "";

  const ourEntries = resolveTeamRosterIds(ourTeam).map((e) => ({
    ...e,
    riotId: e.riotId ?? MY_TEAM_RIOT_IDS[e.role as RoleKey] ?? null,
  }));
  const opponentEntries = resolveTeamRosterIds(opponent);

  try {
    const [ourStats, opponentStats] = await Promise.all([
      fetchTeamPlayerStats(ourTeam, ourEntries, { forceLive }),
      fetchTeamPlayerStats(opponent, opponentEntries, { forceLive }),
    ]);

    const report = analyzeMatchup(
      ourTeam,
      opponent,
      ourStats,
      opponentStats,
      manualNotes,
    );

    return NextResponse.json({
      report,
      ourStats,
      opponentStats,
      fromScan:
        !forceLive && hasTeamScan(ourTeam.slug) && hasTeamScan(opponent.slug),
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Sync failed" },
      { status: 500 },
    );
  }
}
