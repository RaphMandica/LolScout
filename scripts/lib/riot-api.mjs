/**
 * Client Riot minimal pour les scripts Node (rate limit + retry 429).
 */
import fs from "fs";

export const REGION = "euw1";
export const REGIONAL = "europe";
export const DEFAULT_MIN_GAP_MS = 1300;

export function loadApiKeySync(root) {
  const key = fs
    .readFileSync(`${root}/.env`, "utf8")
    .match(/RIOT_API_KEY=(.+)/)?.[1]
    ?.trim();
  if (!key) throw new Error("RIOT_API_KEY manquant dans .env");
  return key;
}

export function createRiotClient(apiKey, minGapMs = DEFAULT_MIN_GAP_MS) {
  let lastCall = 0;

  async function sleep(ms) {
    await new Promise((r) => setTimeout(r, ms));
  }

  async function riotFetch(url, retries = 4) {
    for (let attempt = 0; attempt <= retries; attempt++) {
      const wait = minGapMs - (Date.now() - lastCall);
      if (wait > 0) await sleep(wait);
      lastCall = Date.now();

      const res = await fetch(url, { headers: { "X-Riot-Token": apiKey } });
      if (res.status === 200) return res.json();
      if (res.status === 404) return null;
      if (res.status === 429 && attempt < retries) {
        const retryAfter = Number(res.headers.get("Retry-After") ?? 15);
        console.log(`  ⏳ rate limit, pause ${retryAfter}s…`);
        await sleep(retryAfter * 1000);
        continue;
      }
      const body = await res.text();
      throw new Error(`Riot ${res.status}: ${body.slice(0, 200)}`);
    }
    throw new Error("Riot: max retries");
  }

  return {
    getAccount(gameName, tagLine) {
      const url = `https://${REGIONAL}.api.riotgames.com/riot/account/v1/accounts/by-riot-id/${encodeURIComponent(gameName)}/${encodeURIComponent(tagLine)}`;
      return riotFetch(url);
    },
    getMasteries(puuid) {
      const url = `https://${REGION}.api.riotgames.com/lol/champion-mastery/v4/champion-masteries/by-puuid/${puuid}`;
      return riotFetch(url);
    },
    getMatchIds(puuid, count) {
      const safe = Math.min(Math.max(count, 1), 100);
      const url = `https://${REGIONAL}.api.riotgames.com/lol/match/v5/matches/by-puuid/${puuid}/ids?start=0&count=${safe}`;
      return riotFetch(url);
    },
    getMatch(matchId) {
      const url = `https://${REGIONAL}.api.riotgames.com/lol/match/v5/matches/${matchId}`;
      return riotFetch(url);
    },
  };
}

export async function loadChampionNames() {
  const versions = await fetch(
    "https://ddragon.leagueoflegends.com/api/versions.json",
  ).then((r) => r.json());
  const version = versions[0];
  const data = await fetch(
    `https://ddragon.leagueoflegends.com/cdn/${version}/data/en_US/champion.json`,
  ).then((r) => r.json());
  const map = new Map();
  for (const c of Object.values(data.data)) {
    map.set(Number(c.key), c.name);
  }
  return map;
}
