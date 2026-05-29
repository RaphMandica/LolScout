import overrides from "@/data/riot-id-overrides.json";
import type { RiotIdOverride } from "@/lib/types/team";
import type { Team } from "@/lib/types/team";
import type { RoleKey } from "@/lib/types/team";

const overrideList = overrides as RiotIdOverride[];

function normalize(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function parseRiotId(riotId: string): { gameName: string; tagLine: string } {
  const idx = riotId.lastIndexOf("#");
  if (idx === -1) throw new Error(`Invalid Riot ID: ${riotId}`);
  return {
    gameName: riotId.slice(0, idx),
    tagLine: riotId.slice(idx + 1),
  };
}

export function encodeRiotIdParam(riotId: string): string {
  return encodeURIComponent(riotId);
}

export function decodeRiotIdParam(param: string): string {
  return decodeURIComponent(param);
}

function stripTeamPrefix(s: string): string {
  return s.replace(/^(ark|law|prm|mnrm|trb|glx|mka|soc|tnb|akp|ah|nbu)\s+/i, "").trim();
}

/** Score de correspondance pseudo affiché ↔ gameName Riot */
function matchScore(displayName: string, gameName: string): number {
  const dn = normalize(stripTeamPrefix(displayName));
  const gn = normalize(stripTeamPrefix(gameName));
  if (dn === gn) return 100;
  if (gn.endsWith(dn) || gn.includes(dn)) return 80;
  if (dn.includes(gn)) return 60;
  const dnParts = dn.split(/\s+/).filter((p) => p.length > 2);
  const gnParts = gn.split(/\s+/).filter((p) => p.length > 2);
  const overlap = dnParts.filter((p) => gnParts.some((g) => g.includes(p) || p.includes(g)));
  if (overlap.length > 0) return Math.min(90, overlap.length * 30);
  return 0;
}

export function resolveRiotId(
  team: Team,
  displayName: string,
  role?: RoleKey,
): string | null {
  const override = overrideList.find(
    (o) =>
      o.teamSlug === team.slug &&
      normalize(o.displayName) === normalize(displayName),
  );
  if (override) return override.riotId;

  if (role && team.rid?.[role]) {
    return team.rid[role]!;
  }

  const ap = team.ap ?? [];
  const exact = ap.find((id) => {
    const { gameName } = parseRiotId(id);
    return normalize(gameName) === normalize(displayName);
  });
  if (exact) return exact;

  let best: { id: string; score: number } | null = null;
  for (const id of ap) {
    try {
      const { gameName } = parseRiotId(id);
      const score = matchScore(displayName, gameName);
      if (score > 0 && (!best || score > best.score)) {
        best = { id, score };
      }
    } catch {
      /* skip invalid */
    }
  }
  if (best && best.score >= 60) return best.id;

  return null;
}

export function resolveTeamRosterIds(
  team: Team,
): { role: RoleKey; displayName: string; riotId: string | null }[] {
  const roles: RoleKey[] = ["top", "jungle", "mid", "adc", "support"];
  return roles.map((role) => {
    const displayName = team.r[role] ?? "—";
    const riotId =
      displayName === "—" ? null : resolveRiotId(team, displayName, role);
    return { role, displayName, riotId };
  });
}
