import type { PlayerStats } from "@/lib/riot/player-stats";
import type { RoleKey, Roster, Team } from "@/lib/types/team";

export type { RoleKey };

export type PlayerRow = PlayerStats & { role: string; displayName: string };

export const ROLE_ORDER: {
  key: RoleKey;
  label: string;
  short: string;
  icon: string;
  color: string;
  border: string;
  bg: string;
}[] = [
  {
    key: "top",
    label: "Toplaner",
    short: "TOP",
    icon: "🛡️",
    color: "text-[#d17f20]",
    border: "border-[#d17f20]/50",
    bg: "bg-[#d17f20]/10",
  },
  {
    key: "jungle",
    label: "Jungler",
    short: "JGL",
    icon: "🌿",
    color: "text-[#2ecc71]",
    border: "border-[#2ecc71]/50",
    bg: "bg-[#2ecc71]/10",
  },
  {
    key: "mid",
    label: "Midlaner",
    short: "MID",
    icon: "⚡",
    color: "text-[#5688e5]",
    border: "border-[#5688e5]/50",
    bg: "bg-[#5688e5]/10",
  },
  {
    key: "adc",
    label: "ADC",
    short: "ADC",
    icon: "🏹",
    color: "text-[#e84057]",
    border: "border-[#e84057]/50",
    bg: "bg-[#e84057]/10",
  },
  {
    key: "support",
    label: "Support",
    short: "SUP",
    icon: "💫",
    color: "text-[#a855f7]",
    border: "border-[#a855f7]/50",
    bg: "bg-[#a855f7]/10",
  },
];

export interface ChampRec {
  champion: string;
  winRate: number;
  games: number;
  reason: string;
}

export interface RoleAdvice {
  role: RoleKey;
  ourName: string;
  opponentName: string;
  opponentPool: ChampRec[];
  recommendedPicks: ChampRec[];
  recommendedBans: ChampRec[];
  avoidPicking: ChampRec[];
  tips: string[];
  threatLevel: "low" | "medium" | "high";
  hasStats: boolean;
  recentSampleSize?: number;
}

function isRoleKey(r: string): r is RoleKey {
  return ROLE_ORDER.some((x) => x.key === r);
}

export function rosterName(roster: Roster, role: RoleKey): string {
  return roster[role] ?? "—";
}

export function indexPlayersByRole(players: PlayerRow[]): Partial<Record<RoleKey, PlayerRow>> {
  const out: Partial<Record<RoleKey, PlayerRow>> = {};
  for (const p of players) {
    if (isRoleKey(p.role)) out[p.role] = p;
  }
  return out;
}

function detectOneTrick(recent: PlayerStats["recent"]): boolean {
  const total = recent.reduce((s, c) => s + c.games, 0);
  if (total < 5) return false;
  const top3 = recent.slice(0, 3).reduce((s, c) => s + c.games, 0);
  return top3 / total >= 0.7;
}

function dedupeChamps(
  entries: { championName: string; winRate: number; games: number }[],
): { championName: string; winRate: number; games: number }[] {
  const seen = new Set<string>();
  const out: { championName: string; winRate: number; games: number }[] = [];
  for (const c of entries) {
    const key = c.championName.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(c);
  }
  return out;
}

export function getRoleAdvice(
  role: RoleKey,
  ourTeam: Team,
  opponent: Team,
  our?: PlayerRow,
  opp?: PlayerRow,
): RoleAdvice {
  const ourName = our?.displayName ?? rosterName(ourTeam.r, role);
  const opponentName = opp?.displayName ?? rosterName(opponent.r, role);
  const tips: string[] = [];
  let threatLevel: RoleAdvice["threatLevel"] = "low";

  if (!opp || opp.error) {
    tips.push("Sync Riot pour voir le pool ranked de cet adversaire.");
    if (role === "mid" || role === "jungle") {
      tips.push(`${opponentName} est souvent décisif sur cette lane — respect en early.`);
    }
    return {
      role,
      ourName,
      opponentName,
      opponentPool: [],
      recommendedPicks: [],
      recommendedBans: [],
      avoidPicking: [],
      tips,
      threatLevel: "medium",
      hasStats: false,
      recentSampleSize: 0,
    };
  }

  const recent = dedupeChamps(opp.recent);
  const ourRecent = dedupeChamps(our?.recent ?? []);
  const theirNames = new Set(recent.map((c) => c.championName.toLowerCase()));

  const sample = opp.recentSampleSize;

  const opponentPool: ChampRec[] = recent.slice(0, 6).map((c) => ({
    champion: c.championName,
    winRate: c.winRate,
    games: c.games,
    reason: `${c.winRate}% WR · ${sample ? `${c.games}/${sample} dernières parties` : `${c.games} parties`}`,
  }));

  const recommendedBans: ChampRec[] = recent
    .filter((c) => c.games >= 3 && c.winRate >= 52)
    .slice(0, 4)
    .map((c) => ({
      champion: c.championName,
      winRate: c.winRate,
      games: c.games,
      reason: `Comfort pick de ${opponentName} (${c.winRate}% WR)`,
    }));

  const recommendedPicks: ChampRec[] = ourRecent
    .filter((c) => c.games >= 2 && c.winRate >= 45 && !theirNames.has(c.championName.toLowerCase()))
    .sort((a, b) => b.winRate - a.winRate || b.games - a.games)
    .slice(0, 5)
    .map((c) => ({
      champion: c.championName,
      winRate: c.winRate,
      games: c.games,
      reason: `Ton pool — ${c.winRate}% WR, hors mains adverse`,
    }));

  if (!recommendedPicks.length && ourRecent.length) {
    const fallback = ourRecent
      .filter((c) => c.games >= 2)
      .sort((a, b) => b.winRate - a.winRate)[0];
    if (fallback) {
      recommendedPicks.push({
        champion: fallback.championName,
        winRate: fallback.winRate,
        games: fallback.games,
        reason: `Meilleur pick dispo (${fallback.winRate}% WR) — adverse le joue aussi parfois`,
      });
    }
  }

  const avoidPicking: ChampRec[] = recent
    .filter((c) => c.games >= 4 && c.winRate >= 55)
    .slice(0, 3)
    .map((c) => ({
      champion: c.championName,
      winRate: c.winRate,
      games: c.games,
      reason: `Adversaire fort dessus`,
    }));

  const oneTrick = detectOneTrick(opp.recent);
  if (oneTrick && recent[0]) {
    threatLevel = "high";
    tips.push(
      `One-trick / pool concentré — ban ${recent[0].championName} ou le counter en draft.`,
    );
  } else if (recent[0]?.winRate >= 60 && recent[0].games >= 4) {
    threatLevel = "high";
    tips.push(`Menace sur ${recent[0].championName} (${recent[0].winRate}% WR).`);
  } else if (recent.some((c) => c.winRate >= 55 && c.games >= 5)) {
    threatLevel = "medium";
  }

  const weak = recent.filter((c) => c.games >= 3 && c.winRate < 42);
  if (weak.length) {
    tips.push(
      `Adversaire en difficulté sur ${weak.map((c) => c.championName).join(", ")} — pick agressif possible.`,
    );
  }

  if (recommendedPicks.length) {
    tips.push(`Priorité pick : ${recommendedPicks.slice(0, 2).map((p) => p.champion).join(" ou ")}.`);
  } else if (!our || our.error) {
    tips.push("Pas assez de data sur ton pool — sync Riot ou check OP.GG.");
  }

  if (role === "jungle") {
    tips.push("Ward son quadrant level 1–3 si tu joues contre son main.");
  } else if (role === "support") {
    tips.push("Regarde son duo bot si ADC adverse a un pool similaire.");
  }

  return {
    role,
    ourName,
    opponentName,
    opponentPool,
    recommendedPicks,
    recommendedBans,
    avoidPicking,
    tips,
    threatLevel,
    hasStats: true,
    recentSampleSize: sample,
  };
}
