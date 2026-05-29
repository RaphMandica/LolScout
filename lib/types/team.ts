export type RoleKey = "top" | "jungle" | "mid" | "adc" | "support";

export type Roster = Partial<Record<RoleKey, string>>;

export interface Team {
  n: string;
  slug: string;
  tc: number;
  ts: string[];
  r: Roster;
  og?: string;
  /** Joueurs connus (all-time) — gameName#tagLine */
  ap?: string[];
  /** Riot ID par rôle (dernier tournoi OP.GG, ordre top→sup) */
  rid?: Partial<Record<RoleKey, string>>;
}

export interface RiotIdOverride {
  teamSlug: string;
  displayName: string;
  riotId: string;
}
