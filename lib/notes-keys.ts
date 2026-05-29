export function teamNoteKey(slug: string): string {
  return `team:${slug}`;
}

export function playerNoteKey(riotId: string): string {
  return `player:${riotId.toLowerCase()}`;
}
