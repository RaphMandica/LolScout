/**
 * Scan batch Riot — respecte le rate limit (1 appel ~1,3s).
 * Sauvegarde joueur par joueur → tu peux laisser tourner plusieurs heures.
 *
 * Prérequis recommandé : npm run validate-riot  (index comptes → moins d'appels)
 *
 * Usage:
 *   npm run scan-stats                    # 39 équipes, ~2–3 h
 *   npm run scan-stats -- --team=thg      # une équipe
 *   npm run scan-stats -- --force         # tout refaire
 *   npm run scan-stats -- --gap=1500      # délai entre appels (ms)
 *
 * Reprise auto : si le script s'arrête, relance la même commande (sans --force).
 * Arrête `npm run dev` pendant le scan pour ne pas consommer la même clé API.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import {
  createRiotClient,
  loadApiKeySync,
  loadChampionNames,
} from "./lib/riot-api.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");

const MATCH_HISTORY_COUNT = 30;
const ROLES = ["top", "jungle", "mid", "adc", "support"];
const OUT_DIR = path.join(root, "data", "team-stats", "teams");
const MANIFEST_PATH = path.join(root, "data", "team-stats", "manifest.json");

const args = process.argv.slice(2);
const teamFilter = args.find((a) => a.startsWith("--team="))?.split("=")[1];
const force = args.includes("--force");
const gapArg = args.find((a) => a.startsWith("--gap="));
const MIN_GAP_MS = gapArg ? Number(gapArg.split("=")[1]) : 1300;

function norm(s) {
  return String(s)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function parseRiotId(id) {
  const i = id.lastIndexOf("#");
  if (i === -1) return null;
  return { gameName: id.slice(0, i), tagLine: id.slice(i + 1) };
}

function tagVariants(tagLine) {
  return [...new Set([tagLine, tagLine.toUpperCase(), tagLine.toLowerCase()])];
}

function loadOverrides() {
  try {
    return JSON.parse(
      fs.readFileSync(path.join(root, "data", "riot-id-overrides.json"), "utf8"),
    );
  } catch {
    return [];
  }
}

function loadAccountIndex() {
  try {
    return JSON.parse(
      fs.readFileSync(path.join(root, "data", "riot-account-index.json"), "utf8"),
    );
  } catch {
    return null;
  }
}

function resolveRosterEntries(team, overrides) {
  return ROLES.map((role) => {
    const displayName = team.r?.[role] ?? "—";
    if (displayName === "—") {
      return { role, displayName, riotId: null };
    }
    const ov = overrides.find(
      (o) => o.teamSlug === team.slug && norm(o.displayName) === norm(displayName),
    );
    const riotId = ov?.riotId ?? team.rid?.[role] ?? null;
    return { role, displayName, riotId };
  });
}

function playerIsDone(p) {
  if (!p?.fetchedAt) return false;
  if (p.error) return true;
  return Boolean(p.puuid);
}

function loadPartialTeam(outPath) {
  if (!fs.existsSync(outPath)) return null;
  try {
    return JSON.parse(fs.readFileSync(outPath, "utf8"));
  } catch {
    return null;
  }
}

function writeTeamFile(team, players) {
  const ok = players.filter((p) => !p.error).length;
  const payload = {
    slug: team.slug,
    teamName: team.n,
    tournament: team.ts?.[team.ts.length - 1] ?? null,
    scannedAt: new Date().toISOString(),
    matchHistoryCount: MATCH_HISTORY_COUNT,
    players,
    stats: { roster: players.length, ok, failed: players.length - ok },
  };
  const outPath = path.join(OUT_DIR, `${team.slug}.json`);
  fs.writeFileSync(outPath, JSON.stringify(payload), "utf8");
  return payload;
}

function updateManifest(manifest, team, payload) {
  manifest.teams[team.slug] = {
    teamName: team.n,
    scannedAt: payload.scannedAt,
    ...payload.stats,
  };
  manifest.updatedAt = new Date().toISOString();
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2), "utf8");
}

async function resolvePuuid(riot, riotId, index) {
  const fromIndex = index?.validated?.[riotId];
  if (fromIndex?.ok && fromIndex.puuid) {
    return {
      puuid: fromIndex.puuid,
      canonicalId: fromIndex.canonical ?? riotId,
    };
  }

  const parsed = parseRiotId(riotId);
  if (!parsed) return null;

  for (const tag of tagVariants(parsed.tagLine)) {
    const acc = await riot.getAccount(parsed.gameName, tag);
    if (acc?.puuid) {
      return {
        puuid: acc.puuid,
        canonicalId: `${acc.gameName}#${acc.tagLine}`,
      };
    }
  }
  return null;
}

async function aggregateMatches(riot, puuid, matchIds, champNames) {
  const byChamp = new Map();
  let matchesAnalyzed = 0;

  for (const id of matchIds) {
    try {
      const match = await riot.getMatch(id);
      if (!match?.info?.participants) continue;
      const p = match.info.participants.find((x) => x.puuid === puuid);
      if (!p) continue;
      matchesAnalyzed += 1;
      const cur = byChamp.get(p.championId) ?? { games: 0, wins: 0 };
      cur.games += 1;
      if (p.win) cur.wins += 1;
      byChamp.set(p.championId, cur);
    } catch (e) {
      console.log(`    ⚠ match ${id}: ${e.message}`);
    }
  }

  const recent = [...byChamp.entries()]
    .map(([championId, { games, wins }]) => ({
      championId,
      championName: champNames.get(championId) ?? `Champion ${championId}`,
      games,
      wins,
      winRate: games > 0 ? Math.round((wins / games) * 100) : 0,
    }))
    .sort((a, b) => b.games - a.games);

  return { recent, matchesAnalyzed };
}

async function fetchPlayerStats(riot, entry, index, champNames) {
  const base = {
    role: entry.role,
    displayName: entry.displayName,
    riotId: entry.riotId ?? "",
    puuid: "",
    mastery: [],
    recent: [],
    recentSampleSize: 0,
    fetchedAt: new Date().toISOString(),
    error: null,
  };

  if (!entry.riotId) {
    return { ...base, error: "Riot ID non résolu" };
  }

  try {
    const resolved = await resolvePuuid(riot, entry.riotId, index);
    if (!resolved) {
      return { ...base, error: "Compte Riot introuvable" };
    }

    const { puuid, canonicalId } = resolved;
    const masteriesRaw = (await riot.getMasteries(puuid)) ?? [];
    const masteries = masteriesRaw
      .sort((a, b) => b.championPoints - a.championPoints)
      .slice(0, 7)
      .map((m) => ({
        championId: m.championId,
        championName: champNames.get(m.championId) ?? `Champion ${m.championId}`,
        games: 0,
        wins: 0,
        winRate: 0,
      }));

    const matchIds = (await riot.getMatchIds(puuid, MATCH_HISTORY_COUNT)) ?? [];
    const { recent, matchesAnalyzed } = await aggregateMatches(
      riot,
      puuid,
      matchIds,
      champNames,
    );

    return {
      ...base,
      riotId: canonicalId,
      puuid,
      mastery: masteries,
      recent,
      recentSampleSize: matchesAnalyzed,
      error: null,
    };
  } catch (e) {
    return { ...base, error: e.message ?? "Erreur Riot" };
  }
}

async function scanTeam(team, riot, index, overrides, champNames, manifest) {
  const outPath = path.join(OUT_DIR, `${team.slug}.json`);
  const entries = resolveRosterEntries(team, overrides);

  let players = [];
  if (!force) {
    const partial = loadPartialTeam(outPath);
    if (partial?.players?.length) {
      players = partial.players;
      const done = players.filter(playerIsDone).length;
      if (done === ROLES.length) {
        console.log(`  ⏭ ${team.n} — 5/5 joueurs déjà OK (utilise --force pour refaire)`);
        updateManifest(manifest, team, partial);
        return partial;
      }
      if (done > 0) {
        console.log(`  ↻ ${team.n} — reprise (${done}/5 joueurs déjà faits)`);
      }
    }
  }

  console.log(`\n📋 ${team.n} (${team.slug})`);

  for (const entry of entries) {
    const existing = players.find((p) => p.role === entry.role);
    if (!force && existing && playerIsDone(existing)) {
      console.log(`  ${entry.role.padEnd(8)} ${entry.displayName}… ⏭ déjà fait`);
      continue;
    }

    process.stdout.write(`  ${entry.role.padEnd(8)} ${entry.displayName}… `);
    const stats = await fetchPlayerStats(riot, entry, index, champNames);
    const idx = players.findIndex((p) => p.role === entry.role);
    if (idx >= 0) players[idx] = stats;
    else players.push(stats);

    console.log(stats.error ? `❌ ${stats.error}` : `✓ ${stats.recentSampleSize} games`);

    const payload = writeTeamFile(team, players);
    updateManifest(manifest, team, payload);
  }

  return writeTeamFile(team, players);
}

async function main() {
  const apiKey = loadApiKeySync(root);
  const riot = createRiotClient(apiKey, MIN_GAP_MS);
  const teams = JSON.parse(fs.readFileSync(path.join(root, "data", "teams.json"), "utf8"));
  const overrides = loadOverrides();
  const index = loadAccountIndex();

  if (!index?.validated) {
    console.log(
      "⚠ Pas de data/riot-account-index.json — lance d'abord: npm run validate-riot\n",
    );
  }

  let toScan = teams;
  if (teamFilter) {
    toScan = teams.filter((t) => t.slug === teamFilter);
    if (!toScan.length) {
      console.error(`Équipe introuvable: ${teamFilter}`);
      process.exit(1);
    }
  }

  const callsPerPlayer = 2 + MATCH_HISTORY_COUNT;
  const totalPlayers = toScan.length * 5;
  const etaMin = Math.ceil((totalPlayers * callsPerPlayer * MIN_GAP_MS) / 60000);

  console.log("═══════════════════════════════════════════");
  console.log(" LoL Scout — scan batch (rate limit safe)");
  console.log("═══════════════════════════════════════════");
  console.log(`Équipes : ${toScan.length}`);
  console.log(`Joueurs : ~${totalPlayers}`);
  console.log(`Parties / joueur : ${MATCH_HISTORY_COUNT}`);
  console.log(`Délai API    : ${MIN_GAP_MS} ms`);
  console.log(`Durée estim. : ~${etaMin} min`);
  console.log(`Sortie       : data/team-stats/teams/*.json`);
  console.log(`Reprise      : relance sans --force si interrompu\n`);

  fs.mkdirSync(OUT_DIR, { recursive: true });
  console.log("Chargement champions (Data Dragon)…");
  const champNames = await loadChampionNames();

  let manifest = { teams: {}, matchHistoryCount: MATCH_HISTORY_COUNT, minGapMs: MIN_GAP_MS };
  if (fs.existsSync(MANIFEST_PATH) && !force) {
    try {
      manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"));
      manifest.teams ??= {};
    } catch {
      /* fresh manifest */
    }
  }
  manifest.startedAt = manifest.startedAt ?? new Date().toISOString();

  let totalOk = 0;
  let totalFail = 0;

  for (let i = 0; i < toScan.length; i++) {
    const team = toScan[i];
    console.log(`\n[équipe ${i + 1}/${toScan.length}]`);
    const result = await scanTeam(team, riot, index, overrides, champNames, manifest);
    totalOk += result.stats.ok;
    totalFail += result.stats.failed;
  }

  manifest.finishedAt = new Date().toISOString();
  manifest.totals = {
    teams: toScan.length,
    playersOk: totalOk,
    playersFailed: totalFail,
  };
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2), "utf8");

  console.log("\n═══════════════════════════════════════════");
  console.log(" ✅ Scan terminé");
  console.log(`    ${totalOk} joueurs OK · ${totalFail} échecs`);
  console.log("    Le site lit ces JSON — plus d'API au chargement.");
  console.log("═══════════════════════════════════════════\n");
}

main().catch((e) => {
  console.error("\n❌", e.message ?? e);
  console.error("Relance npm run scan-stats pour reprendre (sans --force).\n");
  process.exit(1);
});
