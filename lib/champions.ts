import "server-only";

import { cacheGet, cacheSet } from "@/lib/cache";

type DDragonChampion = { key: string; id: string; name: string };
type DDragonResponse = { data: Record<string, DDragonChampion> };

let memoryMap: Map<number, string> | null = null;

export async function getChampionNameMap(): Promise<Map<number, string>> {
  if (memoryMap) return memoryMap;

  const cached = await cacheGet<Record<string, string>>("ddragon-champions");
  if (cached) {
    memoryMap = new Map(Object.entries(cached).map(([k, v]) => [Number(k), v]));
    return memoryMap;
  }

  const versionsRes = await fetch(
    "https://ddragon.leagueoflegends.com/api/versions.json",
    { next: { revalidate: 86400 } },
  );
  const versions = (await versionsRes.json()) as string[];
  const version = versions[0];
  const champRes = await fetch(
    `https://ddragon.leagueoflegends.com/cdn/${version}/data/en_US/champion.json`,
    { next: { revalidate: 86400 } },
  );
  const data = (await champRes.json()) as DDragonResponse;
  const record: Record<string, string> = {};
  for (const c of Object.values(data.data)) {
    record[c.key] = c.name;
  }
  await cacheSet("ddragon-champions", record);
  memoryMap = new Map(Object.entries(record).map(([k, v]) => [Number(k), v]));
  return memoryMap;
}

export async function championName(championId: number): Promise<string> {
  const map = await getChampionNameMap();
  return map.get(championId) ?? `Champion ${championId}`;
}
