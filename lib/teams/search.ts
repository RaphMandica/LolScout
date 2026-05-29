import type { Team } from "@/lib/types/team";

export function normalize(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function searchTeams(teams: Team[], query: string, limit = 12): Team[] {
  const norm = normalize(query);
  if (!norm) return [];
  return teams.filter((t) => normalize(t.n).includes(norm)).slice(0, limit);
}

export function getTeamBySlug(teams: Team[], slug: string): Team | undefined {
  return teams.find((t) => t.slug === slug);
}

export function getTeamByName(teams: Team[], name: string): Team | undefined {
  const norm = normalize(name);
  return teams.find((t) => normalize(t.n) === norm);
}

export function getThreatLevel(tc: number): {
  label: string;
  cls: string;
  icon: string;
} {
  if (tc >= 5) return { label: "DANGER", cls: "badge-red", icon: "🔴" };
  if (tc >= 3) return { label: "EXPÉRIMENTÉ", cls: "badge-gold", icon: "🟡" };
  return { label: "ROOKIE", cls: "badge-blue", icon: "🔵" };
}

export function getBanReco(team: Team): string[] {
  const tips: string[] = [];
  const { tc, r, n } = team;

  if (tc >= 5) {
    tips.push(
      `${n} est une équipe très expérimentée (${tc} tournois). Étudie leur OP.GG attentivement avant le match.`,
    );
  } else if (tc >= 3) {
    tips.push(`${n} a participé à ${tc} tournois — meta partiellement connue.`);
  } else {
    tips.push(`${n} est relativement nouvelle (${tc} tournoi) — peu de data disponible.`);
  }

  if (r.mid) tips.push(`Surveille le mid ${r.mid} — playmaker à neutraliser en priorité.`);
  if (r.jungle) tips.push(`Le jungler ${r.jungle} dicte le rythme — warde sa jungle.`);
  if (r.top) tips.push(`Le toplaner ${r.top} peut split-push — surveille sa mobilité.`);

  return tips;
}
