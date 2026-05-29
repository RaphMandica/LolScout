import "server-only";

import fs from "fs/promises";
import path from "path";

const CACHE_DIR = path.join(process.cwd(), ".cache", "riot");
const TTL_MS = 24 * 60 * 60 * 1000;

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

function cacheFilePath(key: string): string {
  const safe = key.replace(/[^a-zA-Z0-9-_]/g, "_");
  return path.join(CACHE_DIR, `${safe}.json`);
}

export async function cacheGet<T>(key: string): Promise<T | null> {
  const filePath = cacheFilePath(key);
  try {
    const raw = await fs.readFile(filePath, "utf8");
    const entry = JSON.parse(raw) as CacheEntry<T>;
    if (entry.expiresAt > Date.now()) return entry.data;
    await fs.unlink(filePath).catch(() => {});
  } catch {
    /* miss */
  }
  return null;
}

export async function cacheSet<T>(key: string, data: T): Promise<void> {
  const entry: CacheEntry<T> = { data, expiresAt: Date.now() + TTL_MS };
  await fs.mkdir(CACHE_DIR, { recursive: true });
  await fs.writeFile(cacheFilePath(key), JSON.stringify(entry), "utf8");
}
