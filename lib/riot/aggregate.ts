import "server-only";

import { MATCH_HISTORY_COUNT } from "@/config/riot-match-history";
import { cacheGet, cacheSet } from "@/lib/cache";
import { championName } from "@/lib/champions";
import { resolveAccountForRoster } from "@/lib/riot/account-resolve";
import { parseRiotId } from "@/lib/riot-id";
import {
  getChampionMasteries,
  getMatch,
  getRecentMatchIds,
} from "@/lib/riot/client";
import { formatRiotError } from "@/lib/riot/errors";
import { loadTeamScanPlayers } from "@/lib/riot/team-scan";
import {
  normalizePlayerStats,
  type ChampStats,
  type PlayerStats,
} from "@/lib/riot/player-stats";
import type { Team } from "@/lib/types/team";
import type { RoleKey } from "@/lib/types/team";

export type { ChampStats, PlayerStats } from "@/lib/riot/player-stats";
export { normalizePlayerStats } from "@/lib/riot/player-stats";

async function aggregateMatches(
  puuid: string,
  matchIds: string[],
): Promise<{ stats: ChampStats[]; matchesAnalyzed: number }> {
  const byChamp = new Map<number, { games: number; wins: number }>();
  let matchesAnalyzed = 0;

  for (const id of matchIds) {
    try {
      const match = await getMatch(id);
      const p = match.info.participants.find((x) => x.puuid === puuid);
      if (!p) continue;
      matchesAnalyzed += 1;
      const cur = byChamp.get(p.championId) ?? { games: 0, wins: 0 };
      cur.games += 1;
      if (p.win) cur.wins += 1;
      byChamp.set(p.championId, cur);
    } catch {
      /* skip failed match */
    }
  }

  const stats: ChampStats[] = [];
  for (const [championId, { games, wins }] of byChamp) {
    const name = await championName(championId);
    stats.push({
      championId,
      championName: name,
      games,
      wins,
      winRate: games > 0 ? Math.round((wins / games) * 100) : 0,
    });
  }

  return {
    stats: stats.sort((a, b) => b.games - a.games),
    matchesAnalyzed,
  };
}

export async function fetchPlayerStats(
  riotId: string,
  context?: { team?: Team; displayName?: string; role?: RoleKey },
): Promise<PlayerStats> {
  const cacheKey = `player:${riotId.toLowerCase()}`;
  const cached = await cacheGet<PlayerStats>(cacheKey);
  if (cached && !cached.error) return normalizePlayerStats(cached);

  try {
    let puuid: string;
    let canonicalId = riotId;

    if (context?.team && context.displayName) {
      const resolved = await resolveAccountForRoster(
        context.team,
        context.displayName,
        context.role,
      );
      if (!resolved) {
        return {
          riotId,
          puuid: "",
          mastery: [],
          recent: [],
          fetchedAt: new Date().toISOString(),
          error: "Compte Riot introuvable — lance npm run validate-riot pour rafraîchir l'index",
        };
      }
      canonicalId = resolved.riotId;
      puuid = resolved.puuid;
    } else if (riotId.includes("#")) {
      const resolved = await resolveAccountForRoster(
        { n: "", slug: "", tc: 0, ts: [], r: {}, ap: [riotId] },
        parseRiotId(riotId).gameName,
      );
      if (!resolved) {
        return {
          riotId,
          puuid: "",
          mastery: [],
          recent: [],
          fetchedAt: new Date().toISOString(),
          error: "Compte Riot introuvable (pseudo#tag incorrect)",
        };
      }
      canonicalId = resolved.riotId;
      puuid = resolved.puuid;
    } else {
      return {
        riotId,
        puuid: "",
        mastery: [],
        recent: [],
        fetchedAt: new Date().toISOString(),
        error: "Riot ID non résolu",
      };
    }

    const masteries = await getChampionMasteries(puuid);
    const matchIds = await getRecentMatchIds(puuid, MATCH_HISTORY_COUNT);

    const masteryStats: ChampStats[] = await Promise.all(
      masteries.map(async (m) => ({
        championId: m.championId,
        championName: await championName(m.championId),
        games: 0,
        wins: 0,
        winRate: 0,
      })),
    );

    const { stats: recent, matchesAnalyzed } = await aggregateMatches(puuid, matchIds);

    const result: PlayerStats = {
      riotId: canonicalId,
      puuid,
      mastery: masteryStats,
      recent,
      recentSampleSize: matchesAnalyzed,
      fetchedAt: new Date().toISOString(),
    };

    await cacheSet(`player:${canonicalId.toLowerCase()}`, result);
    return result;
  } catch (e) {
    return {
      riotId,
      puuid: "",
      mastery: [],
      recent: [],
      fetchedAt: new Date().toISOString(),
      error: formatRiotError(e),
    };
  }
}

function mapScanToEntries(
  entries: { role: string; displayName: string; riotId: string | null }[],
  scanned: (PlayerStats & { role: string; displayName: string })[],
): (PlayerStats & { role: string; displayName: string })[] {
  const byRole = new Map(scanned.map((p) => [p.role, p]));
  return entries.map((entry) => {
    const hit = byRole.get(entry.role);
    if (hit) {
      return {
        ...normalizePlayerStats(hit),
        role: entry.role,
        displayName: entry.displayName,
      };
    }
    return {
      role: entry.role,
      displayName: entry.displayName,
      riotId: entry.riotId ?? "",
      puuid: "",
      mastery: [],
      recent: [],
      recentSampleSize: 0,
      fetchedAt: new Date().toISOString(),
      error: "Joueur absent du scan — lance npm run scan-stats",
    };
  });
}

export async function fetchTeamPlayerStats(
  team: Team,
  entries: { role: string; displayName: string; riotId: string | null }[],
  options?: { preferScan?: boolean; forceLive?: boolean },
): Promise<(PlayerStats & { role: string; displayName: string })[]> {
  const preferScan = options?.preferScan !== false;
  const forceLive = options?.forceLive === true;

  if (preferScan && !forceLive) {
    const scanned = loadTeamScanPlayers(team.slug);
    if (scanned?.length) {
      return mapScanToEntries(entries, scanned);
    }
  }

  const out: (PlayerStats & { role: string; displayName: string })[] = [];

  for (const entry of entries) {
    if (!entry.riotId && entry.displayName === "—") {
      out.push({
        role: entry.role,
        displayName: entry.displayName,
        riotId: "",
        puuid: "",
        mastery: [],
        recent: [],
        fetchedAt: new Date().toISOString(),
        error: "Riot ID non résolu",
      });
      continue;
    }
    const stats = await fetchPlayerStats(entry.riotId ?? entry.displayName, {
      team,
      displayName: entry.displayName,
      role: entry.role as RoleKey,
    });
    out.push({
      ...normalizePlayerStats(stats),
      role: entry.role,
      displayName: entry.displayName,
    });
  }

  return out;
}
