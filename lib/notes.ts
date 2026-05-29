import fs from "fs/promises";
import path from "path";

export { teamNoteKey, playerNoteKey } from "@/lib/notes-keys";

export interface ManualNotesStore {
  teams: Record<string, string>;
  players: Record<string, string>;
}

const NOTES_PATH = path.join(process.cwd(), "data", "manual-notes.json");

const DEFAULT: ManualNotesStore = { teams: {}, players: {} };

export async function loadNotes(): Promise<ManualNotesStore> {
  try {
    const raw = await fs.readFile(NOTES_PATH, "utf8");
    return { ...DEFAULT, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT };
  }
}

export async function saveNotes(notes: ManualNotesStore): Promise<void> {
  await fs.mkdir(path.dirname(NOTES_PATH), { recursive: true });
  await fs.writeFile(NOTES_PATH, JSON.stringify(notes, null, 2), "utf8");
}
