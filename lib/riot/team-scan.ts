import "server-only";

import fs from "fs";
import path from "path";
import { normalizePlayerStats, type PlayerStats } from "@/lib/riot/player-stats";

export type ScannedPlayerRow = PlayerStats & {
  role: string;
  displayName: string;
};

export interface TeamScanFile {
  slug: string;
  teamName: string;
  scannedAt: string;
  matchHistoryCount: number;
  players: ScannedPlayerRow[];
}

function scanFilePath(slug: string): string {
  return path.join(process.cwd(), "data", "team-stats", "teams", `${slug}.json`);
}

export function loadTeamScan(slug: string): TeamScanFile | null {
  const filePath = scanFilePath(slug);
  try {
    const raw = fs.readFileSync(filePath, "utf8");
    return JSON.parse(raw) as TeamScanFile;
  } catch {
    return null;
  }
}

export function loadTeamScanPlayers(slug: string): ScannedPlayerRow[] | null {
  const scan = loadTeamScan(slug);
  if (!scan?.players?.length) return null;
  return scan.players.map((p) => normalizePlayerStats(p));
}

export function hasTeamScan(slug: string): boolean {
  return fs.existsSync(scanFilePath(slug));
}
