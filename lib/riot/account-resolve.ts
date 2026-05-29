import "server-only";

import fs from "fs";
import path from "path";
import { parseRiotId } from "@/lib/riot-id";
import { getAccountByRiotId } from "@/lib/riot/client";
import type { Team } from "@/lib/types/team";
import type { RoleKey } from "@/lib/types/team";

type IndexEntry = { ok: boolean; canonical?: string; puuid?: string };

type AccountIndex = {
  validated: Record<string, IndexEntry & { input?: string }>;
  byGameName: Record<string, string[]>;
};

let indexCache: AccountIndex | null = null;

function loadIndex(): AccountIndex | null {
  if (indexCache) return indexCache;
  const indexPath = path.join(process.cwd(), "data", "riot-account-index.json");
  try {
    indexCache = JSON.parse(fs.readFileSync(indexPath, "utf8")) as AccountIndex;
    return indexCache;
  } catch {
    return null;
  }
}

function tagVariants(tagLine: string): string[] {
  return [...new Set([tagLine, tagLine.toUpperCase(), tagLine.toLowerCase()])];
}

/** Candidats limités au roster actuel (rid + ap du tournoi, max ~5) */
export function buildCandidateRiotIds(
  team: Team,
  _displayName: string,
  role?: RoleKey,
): string[] {
  const unique: string[] = [];
  const seen = new Set<string>();

  const add = (id: string | null | undefined) => {
    if (!id?.includes("#")) return;
    const key = id.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    unique.push(id);
  };

  if (role && team.rid?.[role]) add(team.rid[role]);
  for (const id of team.ap ?? []) add(id);
  for (const id of Object.values(team.rid ?? {})) add(id);

  const index = loadIndex();
  const expanded: string[] = [];
  for (const id of unique) {
    expanded.push(id);
    const indexed = index?.validated[id];
    if (indexed?.ok && indexed.canonical) expanded.push(indexed.canonical);
    try {
      const { tagLine } = parseRiotId(id);
      for (const tag of tagVariants(tagLine)) {
        const p = parseRiotId(id);
        expanded.push(`${p.gameName}#${tag}`);
      }
    } catch {
      /* skip */
    }
  }

  const out: string[] = [];
  const u = new Set<string>();
  for (const id of expanded) {
    const k = id.toLowerCase();
    if (!u.has(k)) {
      u.add(k);
      out.push(id);
    }
  }
  return out.slice(0, 12);
}

export async function resolveAccountWithFallback(
  candidates: string[],
): Promise<{ riotId: string; puuid: string } | null> {
  const index = loadIndex();

  for (const candidate of candidates) {
    const fromIndex = index?.validated[candidate];
    if (fromIndex?.ok && fromIndex.canonical && fromIndex.puuid) {
      return { riotId: fromIndex.canonical, puuid: fromIndex.puuid };
    }
  }

  for (const candidate of candidates) {
    try {
      const account = await getAccountByRiotId(candidate);
      return {
        riotId: `${account.gameName}#${account.tagLine}`,
        puuid: account.puuid,
      };
    } catch {
      /* try next */
    }
  }

  return null;
}

export async function resolveAccountForRoster(
  team: Team,
  displayName: string,
  role?: RoleKey,
): Promise<{ riotId: string; puuid: string } | null> {
  return resolveAccountWithFallback(
    buildCandidateRiotIds(team, displayName, role),
  );
}
