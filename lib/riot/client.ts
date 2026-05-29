import { parseRiotId } from "@/lib/riot-id";

const REGION = "euw1";
const REGIONAL = "europe";

class RiotRateLimiter {
  private queue: Promise<void> = Promise.resolve();
  private lastAt = 0;
  private readonly minGapMs = 100;

  schedule<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.queue.then(async () => {
      const wait = this.minGapMs - (Date.now() - this.lastAt);
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      this.lastAt = Date.now();
      return fn();
    });
    this.queue = run.then(() => undefined, () => undefined);
    return run;
  }
}

const limiter = new RiotRateLimiter();

function apiKey(): string {
  const key = process.env.RIOT_API_KEY?.trim();
  if (!key) throw new Error("RIOT_API_KEY is not set");
  return key;
}

async function riotFetch<T>(url: string): Promise<T> {
  return limiter.schedule(async () => {
    const res = await fetch(url, {
      headers: { "X-Riot-Token": apiKey() },
      next: { revalidate: 0 },
    });
    if (res.status === 404) throw new RiotNotFoundError(url);
    if (!res.ok) {
      const body = await res.text();
      const err = new Error(`Riot API ${res.status}: ${body}`) as Error & {
        status?: number;
      };
      err.status = res.status;
      throw err;
    }
    return res.json() as Promise<T>;
  });
}

export class RiotNotFoundError extends Error {
  constructor(url: string) {
    super(`Not found: ${url}`);
    this.name = "RiotNotFoundError";
  }
}

export interface AccountDto {
  puuid: string;
  gameName: string;
  tagLine: string;
}

export interface ChampionMasteryDto {
  championId: number;
  championLevel: number;
  championPoints: number;
}

export type MatchIdsResponse = string[];

export async function getAccountByRiotId(riotId: string): Promise<AccountDto> {
  const { gameName, tagLine } = parseRiotId(riotId);
  const url = `https://${REGIONAL}.api.riotgames.com/riot/account/v1/accounts/by-riot-id/${encodeURIComponent(gameName)}/${encodeURIComponent(tagLine)}`;
  return riotFetch<AccountDto>(url);
}

export async function getChampionMasteries(
  puuid: string,
): Promise<ChampionMasteryDto[]> {
  const url = `https://${REGION}.api.riotgames.com/lol/champion-mastery/v4/champion-masteries/by-puuid/${puuid}`;
  const all = await riotFetch<ChampionMasteryDto[]>(url);
  return all.sort((a, b) => b.championPoints - a.championPoints).slice(0, 7);
}

/**
 * Dernières parties via Match-V5 (sans filtre de file).
 * Inclut en général solo/duo, flex, normals — selon ce que le joueur a joué récemment.
 * @param count max 100 (limite Riot)
 */
export async function getRecentMatchIds(
  puuid: string,
  count = 30,
): Promise<string[]> {
  const safeCount = Math.min(Math.max(count, 1), 100);
  const url = `https://${REGIONAL}.api.riotgames.com/lol/match/v5/matches/by-puuid/${puuid}/ids?start=0&count=${safeCount}`;
  return riotFetch<MatchIdsResponse>(url);
}

export interface MatchDto {
  metadata: { participants: string[] };
  info: {
    gameDuration: number;
    participants: {
      puuid: string;
      championId: number;
      teamPosition: string;
      win: boolean;
      kills: number;
      deaths: number;
      assists: number;
    }[];
  };
}

export async function getMatch(matchId: string): Promise<MatchDto> {
  const url = `https://${REGIONAL}.api.riotgames.com/lol/match/v5/matches/${matchId}`;
  return riotFetch<MatchDto>(url);
}
