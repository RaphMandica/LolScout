import Link from "next/link";
import { TeamSearch } from "@/components/TeamSearch";
import { MY_TEAM_NAME, MY_TEAM_SLUG } from "@/config/my-team";
import { getAllTeams } from "@/lib/teams";

export default function HomePage() {
  const teams = getAllTeams();
  const tournois = new Set(teams.flatMap((t) => t.ts));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-4 border-b border-border pb-4 text-xs text-muted">
        <span>
          <strong className="text-gold">{teams.length}</strong> équipes
        </span>
        <span>
          <strong className="text-gold">{tournois.size}</strong> tournois
        </span>
        <span>
          Équipe maison:{" "}
          <Link href={`/team/${MY_TEAM_SLUG}`} className="text-gold2 hover:underline">
            {MY_TEAM_NAME}
          </Link>
        </span>
      </div>

      <section className="rounded-xl border border-border bg-surface p-6">
        <TeamSearch teams={teams} />
      </section>

      <section className="rounded-xl border border-dashed border-border bg-surface2/50 p-8 text-center text-muted">
        <p className="text-4xl opacity-40">⚔</p>
        <p className="mt-3 text-sm">
          Tape le nom d&apos;une équipe pour voir son roster, son historique et
          lancer une analyse matchup contre{" "}
          <strong className="text-gold2">{MY_TEAM_NAME}</strong>.
        </p>
      </section>
    </div>
  );
}
