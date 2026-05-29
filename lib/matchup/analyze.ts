import "server-only";

import type { MatchupReport, BanSuggestion, OpponentThreat, PickSuggestion } from "@/lib/matchup/report";
import type { PlayerStats } from "@/lib/riot/player-stats";
import type { Team } from "@/lib/types/team";
import { getBanReco } from "@/lib/teams/search";

export type {
  BanSuggestion,
  MatchupReport,
  OpponentThreat,
  PickSuggestion,
} from "@/lib/matchup/report";

const ROLE_IMPACT: Record<string, number> = {
  mid: 5,
  jungle: 4,
  adc: 3,
  top: 2,
  support: 1,
};

function topRecentChamps(stats: PlayerStats, n = 3) {
  return stats.recent.slice(0, n).map((c) => ({
    name: c.championName,
    winRate: c.winRate,
    games: c.games,
  }));
}

function detectOneTrick(stats: PlayerStats): boolean {
  const total = stats.recent.reduce((s, c) => s + c.games, 0);
  if (total < 5) return false;
  const top3 = stats.recent.slice(0, 3).reduce((s, c) => s + c.games, 0);
  return top3 / total >= 0.7;
}

function collectBanCandidates(
  players: (PlayerStats & { role: string; displayName: string })[],
): BanSuggestion[] {
  const bans: BanSuggestion[] = [];

  for (const p of players) {
    if (p.error || !p.recent.length) continue;
    for (const c of p.recent) {
      if (c.games >= 5 && c.winRate >= 55) {
        const impact = ROLE_IMPACT[p.role] ?? 1;
        bans.push({
          champion: c.championName,
          reason: `${p.displayName} (${p.role}) — ${c.winRate}% WR sur ${c.games} games`,
          priority: impact * 10 + c.winRate,
        });
      }
    }
  }

  const seen = new Set<string>();
  return bans
    .sort((a, b) => b.priority - a.priority)
    .filter((b) => {
      const key = b.champion.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 6);
}

function collectPickSuggestions(
  ourPlayers: (PlayerStats & { role: string; displayName: string })[],
  theirPlayers: (PlayerStats & { role: string; displayName: string })[],
): PickSuggestion[] {
  const theirTop = new Set(
    theirPlayers.flatMap((p) => p.recent.slice(0, 5).map((c) => c.championName.toLowerCase())),
  );

  const picks: PickSuggestion[] = [];

  for (const p of ourPlayers) {
    if (p.error || !p.recent.length) continue;
    const best = p.recent.find(
      (c) => c.games >= 3 && c.winRate >= 50 && !theirTop.has(c.championName.toLowerCase()),
    );
    if (best) {
      picks.push({
        role: p.role,
        champion: best.championName,
        reason: `${p.displayName} — ${best.winRate}% WR (${best.games} games), hors pool adverse top`,
      });
    }
  }

  return picks.slice(0, 5);
}

function safePlayerRows(
  rows: (PlayerStats & { role: string; displayName: string })[],
) {
  return rows.map((p) => ({
    ...p,
    mastery: Array.isArray(p.mastery) ? p.mastery : [],
    recent: Array.isArray(p.recent) ? p.recent : [],
  }));
}

export function analyzeMatchup(
  ourTeam: Team,
  opponent: Team,
  ourStats: (PlayerStats & { role: string; displayName: string })[],
  opponentStats: (PlayerStats & { role: string; displayName: string })[],
  manualNotes = "",
): MatchupReport {
  ourStats = safePlayerRows(ourStats);
  opponentStats = safePlayerRows(opponentStats);

  const heuristicTips = getBanReco(opponent);
  const statsAvailable = opponentStats.some((p) => !p.error && p.recent.length > 0);

  const opponentThreats: OpponentThreat[] = opponentStats
    .filter((p) => !p.error && (p.recent.length > 0 || p.mastery.length > 0))
    .map((p) => {
      const oneTrick = detectOneTrick(p);
      const topChamps = topRecentChamps(p);
      let reason = "Pool varié";
      if (oneTrick) reason = "One-trick / pool très concentré";
      else if (topChamps[0]?.winRate >= 60) {
        reason = `Fort sur ${topChamps[0].name}`;
      }
      return {
        role: p.role,
        player: p.displayName,
        topChamps,
        isOneTrick: oneTrick,
        reason,
      };
    })
    .filter((t) => t.topChamps.length > 0 || t.isOneTrick);

  const suggestedBans = collectBanCandidates(opponentStats);
  const suggestedPicks = collectPickSuggestions(ourStats, opponentStats);

  const ourStrengths: string[] = [];
  const opponentWeaknesses: string[] = [];

  if (ourTeam.tc > opponent.tc) {
    ourStrengths.push(
      `Plus d'expérience tournoi (${ourTeam.tc} vs ${opponent.tc}).`,
    );
  } else if (ourTeam.tc < opponent.tc) {
    opponentWeaknesses.push(
      `Adversaire plus expérimenté (${opponent.tc} tournois) — respecter leurs habits.`,
    );
  }

  for (const p of ourStats) {
    const best = p.recent[0];
    if (best && best.winRate >= 55 && best.games >= 5) {
      ourStrengths.push(`${p.displayName}: confort sur ${best.championName} (${best.winRate}% WR).`);
    }
  }

  for (const p of opponentStats) {
    if (p.error) {
      opponentWeaknesses.push(`${p.displayName}: peu de data ranked disponible.`);
    }
    const weak = p.recent.filter((c) => c.games >= 3 && c.winRate < 45);
    if (weak.length) {
      opponentWeaknesses.push(
        `${p.displayName}: faible sur ${weak.map((c) => c.championName).join(", ")}.`,
      );
    }
  }

  if (!statsAvailable) {
    opponentWeaknesses.push(
      "Sync Riot recommandée — stats ranked limitées pour l'instant.",
    );
  }

  return {
    opponentName: opponent.n,
    ourTeamName: ourTeam.n,
    heuristicTips,
    opponentThreats,
    suggestedBans,
    suggestedPicks,
    ourStrengths,
    opponentWeaknesses,
    manualNotes,
    statsAvailable,
  };
}
