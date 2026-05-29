import type { RoleKey } from "@/lib/types/team";

export const MY_TEAM_NAME = "ARK EN CIEL";
export const MY_TEAM_SLUG = "ark-en-ciel";

/** Roster display name → Riot ID (gameName#tagLine) */
export const MY_TEAM_RIOT_IDS: Record<RoleKey, string> = {
  top: "LAW marquis#law",
  jungle: "Elaster#EUW23",
  mid: "LAW HAMTARO#FF15",
  adc: "Amiral des mûres#EUW",
  support: "ÉmiIio#EUW",
};
