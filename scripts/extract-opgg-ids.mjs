/**
 * Extract all Riot IDs (gameName#tag) from OP.GG links in OP.GG Tournois.xlsx
 * Usage: node scripts/extract-opgg-ids.mjs
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const XLSX = require("xlsx");

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const xlsxPath = path.join(root, "OP.GG Tournois.xlsx");
const outPath = path.join(root, "data", "opgg-riot-ids.json");
const outTxtPath = path.join(root, "data", "opgg-riot-ids.txt");

function normalizeRiotId(raw) {
  const trimmed = raw.trim();
  const hash = trimmed.lastIndexOf("#");
  if (hash === -1) return null;
  const gameName = trimmed
    .slice(0, hash)
    .replace(/\+/g, " ")
    .trim();
  const tagLine = trimmed.slice(hash + 1).trim();
  if (!gameName || !tagLine) return null;
  return `${gameName}#${tagLine}`;
}

function decodeSummonersFromUrl(url) {
  const ids = [];
  const lower = url.toLowerCase();
  if (!lower.includes("op.gg")) return ids;

  const summonersMatch = url.match(/summoners=([^&]+)/i);
  if (summonersMatch) {
    const decoded = decodeURIComponent(summonersMatch[1].replace(/\+/g, " "));
    for (const part of decoded.split(",")) {
      const id = normalizeRiotId(part);
      if (id) ids.push(id);
    }
    return ids;
  }

  const singleMatch = url.match(
    /op\.gg\/(?:[a-z]{2}\/)?lol\/summoners\/[^/]+\/([^/?\s]+)/i,
  );
  if (singleMatch) {
    const id = normalizeRiotId(
      decodeURIComponent(singleMatch[1].replace(/\+/g, " ")),
    );
    if (id) ids.push(id);
  }

  return ids;
}

function extractFromCell(value) {
  if (value == null) return [];
  const s = String(value);
  if (!s.toLowerCase().includes("op.gg")) return [];
  const all = [];
  const urlRegex = /https?:\/\/[^\s"'<>]+op\.gg[^\s"'<>]*/gi;
  const matches = s.match(urlRegex) ?? [s];
  for (const url of matches) {
    all.push(...decodeSummonersFromUrl(url));
  }
  if (!matches.length && s.includes("op.gg")) {
    all.push(...decodeSummonersFromUrl(s));
  }
  return all;
}

const wb = XLSX.readFile(xlsxPath);
const globalSet = new Set();
const byTournament = {};
const byTeam = [];
let linkCount = 0;

for (const sheetName of wb.SheetNames) {
  const sheet = wb.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });
  const tournamentIds = new Set();

  for (const row of rows) {
    let teamName = "";
    const rowIds = new Set();

    for (const cell of row) {
      const str = String(cell ?? "").trim();
      if (!str) continue;

      if (
        !str.includes("op.gg") &&
        !teamName &&
        str.length < 80 &&
        !str.startsWith("http")
      ) {
        const maybeTeam = str;
        if (
          maybeTeam &&
          !/^(top|jgl|jungle|mid|adc|sup|support|bot)/i.test(maybeTeam)
        ) {
          teamName = maybeTeam;
        }
      }

      const ids = extractFromCell(cell);
      if (ids.length) linkCount += 1;
      for (const id of ids) {
        rowIds.add(id);
        tournamentIds.add(id);
        globalSet.add(id);
      }
    }

    if (rowIds.size > 0) {
      byTeam.push({
        tournament: sheetName,
        team: teamName || null,
        riotIds: [...rowIds].sort(),
        opggLink: row.find((c) => String(c).includes("op.gg"))?.toString() ?? null,
      });
    }
  }

  byTournament[sheetName] = {
    count: tournamentIds.size,
    riotIds: [...tournamentIds].sort(),
  };
}

const allIds = [...globalSet].sort((a, b) =>
  a.toLowerCase().localeCompare(b.toLowerCase()),
);

const output = {
  extractedAt: new Date().toISOString(),
  sourceFile: "OP.GG Tournois.xlsx",
  stats: {
    tournaments: wb.SheetNames.length,
    opggLinksParsed: linkCount,
    uniqueRiotIds: allIds.length,
    teamRows: byTeam.length,
  },
  allRiotIds: allIds,
  byTournament,
  byTeam,
};

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(output, null, 2), "utf8");
fs.writeFileSync(outTxtPath, allIds.join("\n"), "utf8");

console.log(`Tournaments: ${wb.SheetNames.length}`);
console.log(`OP.GG links parsed: ${linkCount}`);
console.log(`Unique Riot IDs: ${allIds.length}`);
console.log(`Wrote ${outPath}`);
console.log(`Wrote ${outTxtPath}`);
