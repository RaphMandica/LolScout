/**
 * Valide uniquement les ~200 joueurs du tournoi actif (+ overrides ARK EN CIEL).
 * Usage: npm run validate-riot
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const ACTIVE_TOURNAMENT = "95 KOF#6 3031 Mai";
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");

function loadEnv() {
  const key = fs
    .readFileSync(path.join(root, ".env"), "utf8")
    .match(/RIOT_API_KEY=(.+)/)?.[1]
    ?.trim();
  if (!key) throw new Error("RIOT_API_KEY missing in .env");
  return key;
}

function norm(s) {
  return String(s)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function stripPrefix(s) {
  return s.replace(/^(ark|law|prm|mnrm|trb|glx|mka|soc|tnb|akp|ah|nbu)\s+/i, "").trim();
}

function parseRiotId(id) {
  const i = id.lastIndexOf("#");
  if (i === -1) return null;
  return { gameName: id.slice(0, i), tagLine: id.slice(i + 1) };
}

function tagVariants(tagLine) {
  return [...new Set([tagLine, tagLine.toUpperCase(), tagLine.toLowerCase()])];
}

const API_KEY = loadEnv();
/** 100 req / 2 min → ~1,3 s entre chaque appel pour un run long */
const MIN_GAP_MS = 1300;
let lastCall = 0;

async function sleep(ms) {
  await new Promise((r) => setTimeout(r, ms));
}

async function riotLookup(gameName, tagLine, retries = 4) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    const wait = MIN_GAP_MS - (Date.now() - lastCall);
    if (wait > 0) await sleep(wait);
    lastCall = Date.now();

    const url = `https://europe.api.riotgames.com/riot/account/v1/accounts/by-riot-id/${encodeURIComponent(gameName)}/${encodeURIComponent(tagLine)}`;
    const res = await fetch(url, { headers: { "X-Riot-Token": API_KEY } });
    if (res.status === 200) {
      return { ok: true, account: await res.json() };
    }
    if (res.status === 429 && attempt < retries) {
      const retryAfter = Number(res.headers.get("Retry-After") ?? 10);
      console.log(`  rate limit, pause ${retryAfter}s…`);
      await sleep(retryAfter * 1000);
      continue;
    }
    return { ok: false, status: res.status };
  }
  return { ok: false };
}

async function resolveId(riotId, altByGameName) {
  const parsed = parseRiotId(riotId);
  if (!parsed) return { ok: false, input: riotId };

  const attempts = new Set();
  for (const tag of tagVariants(parsed.tagLine)) {
    attempts.add(`${parsed.gameName}#${tag}`);
  }
  for (const alt of altByGameName.get(norm(stripPrefix(parsed.gameName))) ?? []) {
    attempts.add(alt);
  }

  for (const attempt of attempts) {
    const p = parseRiotId(attempt);
    if (!p) continue;
    const r = await riotLookup(p.gameName, p.tagLine);
    if (r.ok) {
      return {
        ok: true,
        input: riotId,
        canonical: `${r.account.gameName}#${r.account.tagLine}`,
        puuid: r.account.puuid,
      };
    }
  }
  return { ok: false, input: riotId };
}

const active = JSON.parse(
  fs.readFileSync(path.join(root, "data", "active-players.json"), "utf8"),
);
const ids = [...new Set(active.riotIds)];

const altByGameName = new Map();
for (const id of ids) {
  const p = parseRiotId(id);
  if (!p) continue;
  const key = norm(stripPrefix(p.gameName));
  if (!altByGameName.has(key)) altByGameName.set(key, new Set());
  altByGameName.get(key).add(id);
}

const etaMin = Math.ceil((ids.length * MIN_GAP_MS) / 60000);
console.log(
  `Validation de ${ids.length} joueurs (${ACTIVE_TOURNAMENT}) — ~${etaMin} min, ne pas lancer de sync en parallèle…`,
);

const validated = {};
const byGameName = {};
let ok = 0;
let fail = 0;

for (let i = 0; i < ids.length; i++) {
  if (i % 20 === 0) console.log(`  ${i}/${ids.length}`);
  const result = await resolveId(ids[i], altByGameName);
  validated[ids[i]] = result;
  if (result.ok) {
    ok++;
    const key = norm(stripPrefix(parseRiotId(result.canonical).gameName));
    if (!byGameName[key]) byGameName[key] = [];
    if (!byGameName[key].includes(result.canonical)) {
      byGameName[key].push(result.canonical);
    }
  } else {
    fail++;
    console.log("  FAIL:", ids[i]);
  }
}

const index = {
  tournament: ACTIVE_TOURNAMENT,
  generatedAt: new Date().toISOString(),
  stats: { total: ids.length, ok, fail },
  validated,
  byGameName,
};

fs.writeFileSync(
  path.join(root, "data", "riot-account-index.json"),
  JSON.stringify(index),
  "utf8",
);

const teams = JSON.parse(fs.readFileSync(path.join(root, "data", "teams.json"), "utf8"));
const ROLES = ["top", "jungle", "mid", "adc", "support"];

for (const team of teams) {
  if (!team.rid) continue;
  for (const role of ROLES) {
    const id = team.rid[role];
    if (!id) continue;
    const v = validated[id];
    if (v?.ok && v.canonical) team.rid[role] = v.canonical;
  }
  if (team.ap) {
    team.ap = team.ap
      .map((id) => validated[id]?.canonical ?? (validated[id]?.ok ? id : null))
      .filter(Boolean);
  }
}

fs.writeFileSync(path.join(root, "data", "teams.json"), JSON.stringify(teams), "utf8");

console.log(`Terminé: ${ok} OK, ${fail} introuvables`);
