export interface ChampStats {
  championId: number;
  championName: string;
  games: number;
  wins: number;
  winRate: number;
}

export interface PlayerStats {
  riotId: string;
  puuid: string;
  mastery: ChampStats[];
  /** Agrégat par champion sur les N dernières parties Riot (pas la saison complète). */
  recent: ChampStats[];
  /** Combien de parties ont été analysées pour `recent` (≤ MATCH_HISTORY_COUNT). */
  recentSampleSize?: number;
  fetchedAt: string;
  error?: string;
}

/** Cached JSON may omit arrays; keep UI from crashing on .map / .length */
export function normalizePlayerStats<T extends PlayerStats>(stats: T): T {
  return {
    ...stats,
    mastery: Array.isArray(stats.mastery) ? stats.mastery : [],
    recent: Array.isArray(stats.recent) ? stats.recent : [],
  };
}
