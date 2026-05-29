/** Client-safe matchup report types and helpers (no Node.js / Riot imports). */

export interface OpponentThreat {
  role: string;
  player: string;
  topChamps: { name: string; winRate: number; games: number }[];
  isOneTrick: boolean;
  reason: string;
}

export interface BanSuggestion {
  champion: string;
  reason: string;
  priority: number;
}

export interface PickSuggestion {
  role: string;
  champion: string;
  reason: string;
}

export interface MatchupReport {
  opponentName: string;
  ourTeamName: string;
  heuristicTips: string[];
  opponentThreats: OpponentThreat[];
  suggestedBans: BanSuggestion[];
  suggestedPicks: PickSuggestion[];
  ourStrengths: string[];
  opponentWeaknesses: string[];
  manualNotes: string;
  statsAvailable: boolean;
}

export function normalizeMatchupReport(report: MatchupReport): MatchupReport {
  return {
    ...report,
    heuristicTips: Array.isArray(report.heuristicTips) ? report.heuristicTips : [],
    opponentThreats: Array.isArray(report.opponentThreats)
      ? report.opponentThreats
      : [],
    suggestedBans: Array.isArray(report.suggestedBans) ? report.suggestedBans : [],
    suggestedPicks: Array.isArray(report.suggestedPicks) ? report.suggestedPicks : [],
    ourStrengths: Array.isArray(report.ourStrengths) ? report.ourStrengths : [],
    opponentWeaknesses: Array.isArray(report.opponentWeaknesses)
      ? report.opponentWeaknesses
      : [],
    manualNotes: typeof report.manualNotes === "string" ? report.manualNotes : "",
  };
}

export function formatBriefing(report: MatchupReport): string {
  const lines = [
    `SCOUTING vs ${report.opponentName}`,
    `Notre équipe: ${report.ourTeamName}`,
    "",
    "🎯 Bans suggérés:",
  ];
  if (report.suggestedBans.length) {
    report.suggestedBans.slice(0, 4).forEach((b, i) => {
      lines.push(`${i + 1}. ${b.champion} — ${b.reason}`);
    });
  } else {
    lines.push("(Sync Riot ou voir OP.GG)");
  }
  lines.push("", "⚠ Menaces:");
  report.opponentThreats.slice(0, 3).forEach((t) => {
    lines.push(`- ${t.player} (${t.role}): ${t.reason}`);
  });
  return lines.join("\n");
}
