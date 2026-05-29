/**
 * Réécrit data/teams.json : uniquement les équipes du dernier tournoi (~39 équipes, ~193 joueurs).
 * Chaque équipe ne garde que le roster, ap (5 Riot ID) et rid du tournoi actif.
 *
 * Usage: node scripts/clean-teams.mjs
 * Prérequis: npm run extract-opgg
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const ACTIVE_TOURNAMENT = "95 KOF#6 3031 Mai";
const ROLES = ["top", "jungle", "mid", "adc", "support"];

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const teamsPath = path.join(root, "data", "teams.json");
const opggPath = path.join(root, "data", "opgg-riot-ids.json");
const activePlayersPath = path.join(root, "data", "active-players.json");
const archivePath = path.join(root, "data", "teams-archive-full.json");

function normName(s) {
  return String(s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function slugify(name) {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function stripTeamPrefix(s) {
  return String(s)
    .replace(/^(ark|law|prm|mnrm|trb|glx|mka|soc|tnb|akp|ah|nbu)\s+/i, "")
    .trim();
}

function parseGameName(riotId) {
  const i = riotId.lastIndexOf("#");
  return i === -1 ? riotId : riotId.slice(0, i);
}

function matchScore(displayName, gameName) {
  const dn = normName(stripTeamPrefix(displayName));
  const gn = normName(stripTeamPrefix(gameName));
  if (dn === gn) return 100;
  if (gn.endsWith(dn) || gn.includes(dn)) return 80;
  if (dn.includes(gn)) return 60;
  const dnParts = dn.split(/\s+/).filter((p) => p.length > 2);
  const gnParts = gn.split(/\s+/).filter((p) => p.length > 2);
  const overlap = dnParts.filter((p) =>
    gnParts.some((g) => g.includes(p) || p.includes(g)),
  );
  if (overlap.length > 0) return Math.min(90, overlap.length * 30);
  return 0;
}

function mapRiotIdsToRoles(roster, riotIds) {
  const rid = {};
  const used = new Set();

  for (const role of ROLES) {
    const displayName = roster[role];
    if (!displayName) continue;

    let best = null;
    for (const id of riotIds) {
      if (used.has(id)) continue;
      const score = matchScore(displayName, parseGameName(id));
      if (score > 0 && (!best || score > best.score)) {
        best = { id, score };
      }
    }
    if (best && best.score >= 50) {
      rid[role] = best.id;
      used.add(best.id);
    }
  }

  return rid;
}

function buildRosterFromIds(riotIds) {
  const roster = {};
  ROLES.forEach((role, i) => {
    if (riotIds[i]) roster[role] = parseGameName(riotIds[i]);
  });
  return roster;
}

const oldTeams = JSON.parse(fs.readFileSync(teamsPath, "utf8"));
const opgg = JSON.parse(fs.readFileSync(opggPath, "utf8"));
const activeRows = opgg.byTeam.filter((r) => r.tournament === ACTIVE_TOURNAMENT);

if (!activeRows.length) {
  console.error(`Aucune équipe pour "${ACTIVE_TOURNAMENT}" — lance npm run extract-opgg`);
  process.exit(1);
}

const oldByName = new Map(oldTeams.map((t) => [normName(t.n), t]));
const cleaned = [];

for (const row of activeRows) {
  if (!row.team || !row.riotIds?.length) continue;

  const riotIds = row.riotIds.filter((id) => id?.includes("#"));
  if (riotIds.length !== 5) {
    console.warn(`⚠ ${row.team}: ${riotIds.length} joueurs (attendu 5)`);
  }

  const existing = oldByName.get(normName(row.team));
  let roster = existing?.r ? { ...existing.r } : buildRosterFromIds(riotIds);

  let rid = mapRiotIdsToRoles(roster, riotIds);
  if (Object.keys(rid).length < Math.min(3, riotIds.length)) {
    roster = { ...roster, ...buildRosterFromIds(riotIds) };
    rid = {};
    ROLES.forEach((role, i) => {
      if (riotIds[i]) rid[role] = riotIds[i];
    });
  }

  cleaned.push({
    n: row.team,
    slug: existing?.slug ?? slugify(row.team),
    tc: 1,
    ts: [ACTIVE_TOURNAMENT],
    r: roster,
    ap: [...riotIds],
    rid,
    og: row.opggLink ?? existing?.og,
  });
}

const allIds = new Set(cleaned.flatMap((t) => t.ap));

if (!fs.existsSync(archivePath) && oldTeams.length > cleaned.length) {
  fs.writeFileSync(archivePath, JSON.stringify(oldTeams), "utf8");
  console.log(`Archive ${oldTeams.length} équipes → ${archivePath}`);
}

fs.writeFileSync(teamsPath, JSON.stringify(cleaned, null, 2), "utf8");

fs.writeFileSync(
  activePlayersPath,
  JSON.stringify(
    {
      tournament: ACTIVE_TOURNAMENT,
      teamCount: cleaned.length,
      playerCount: allIds.size,
      riotIds: [...allIds].sort(),
      teams: cleaned.map((t) => ({
        name: t.n,
        slug: t.slug,
        riotIds: t.ap,
        opggLink: t.og,
      })),
    },
    null,
    2,
  ),
  "utf8",
);

console.log(`Tournoi: ${ACTIVE_TOURNAMENT}`);
console.log(`Équipes: ${oldTeams.length} → ${cleaned.length}`);
console.log(`Joueurs uniques: ${allIds.size}`);
console.log(`Wrote ${teamsPath}`);
