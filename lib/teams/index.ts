import teamsData from "@/data/teams.json";
import type { Team } from "@/lib/types/team";

const teams = teamsData as Team[];

export function getAllTeams(): Team[] {
  return teams;
}

export { searchTeams, getTeamBySlug, getTeamByName, getThreatLevel, getBanReco } from "./search";
