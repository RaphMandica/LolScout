import Link from "next/link";
import { RosterGrid } from "@/components/RosterGrid";
import { getBanReco, getThreatLevel } from "@/lib/teams/search";
import type { Team } from "@/lib/types/team";

export function TeamCard({
  team,
  showMatchupLink = true,
}: {
  team: Team;
  showMatchupLink?: boolean;
}) {
  const threat = getThreatLevel(team.tc);
  const tips = getBanReco(team);
  const latestTournoi = team.ts[team.ts.length - 1] ?? "Inconnu";

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-surface animate-in fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-gradient-to-br from-[#161b30] to-[#0d1021] px-6 py-4">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-wide text-gold2">
            {team.n}
          </h2>
          <p className="mt-1 text-xs text-muted">
            Dernier tournoi: {latestTournoi}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <span className={`rounded-full px-3 py-1 text-xs ${threat.cls}`}>
            {threat.icon} {threat.label}
          </span>
          <span className="badge-gold rounded-full px-3 py-1 text-xs">
            🏆 {team.tc} TOURNOI{team.tc > 1 ? "S" : ""}
          </span>
        </div>
      </div>

      <div className="space-y-6 p-6">
        <section>
          <h3 className="font-display mb-3 text-xs tracking-widest text-muted uppercase">
            Roster (dernier tournoi)
          </h3>
          <RosterGrid roster={team.r} />
        </section>

        <section className="rounded-lg border border-border bg-surface2 p-4">
          <h3 className="font-display mb-2 text-xs tracking-widest text-gold uppercase">
            💡 Conseils scouting
          </h3>
          <ul className="space-y-2 text-sm text-text/90">
            {tips.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ul>
        </section>

        <section>
          <h3 className="font-display mb-2 text-xs tracking-widest text-muted uppercase">
            📅 Historique tournois
          </h3>
          <div className="flex flex-wrap gap-2">
            {team.ts.map((t, i) => (
              <span
                key={t}
                className={`rounded-md border px-2 py-1 text-xs ${
                  i === team.ts.length - 1
                    ? "border-gold/50 bg-gold/10 text-gold2"
                    : "border-border text-muted"
                }`}
              >
                {i === team.ts.length - 1 ? "★ " : ""}
                {t}
              </span>
            ))}
          </div>
        </section>

        {team.ap && team.ap.length > 0 && (
          <section>
            <h3 className="font-display mb-2 text-xs tracking-widest text-muted uppercase">
              👥 Joueurs connus (all-time)
            </h3>
            <div className="flex flex-wrap gap-2">
              {team.ap.slice(0, 12).map((p) => (
                <span
                  key={p}
                  className="rounded-md border border-border bg-bg px-2 py-1 text-xs"
                >
                  {p}
                </span>
              ))}
            </div>
          </section>
        )}

        <div className="flex flex-wrap gap-3">
          {team.og && (
            <a
              href={team.og}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-lg border border-blue/40 bg-blue/10 px-4 py-2 text-sm text-blue hover:bg-blue/20"
            >
              🔗 Voir OP.GG
            </a>
          )}
          {showMatchupLink && (
            <Link
              href={`/matchup?opponent=${team.slug}`}
              className="rounded-lg border border-gold/40 bg-gold/10 px-4 py-2 text-sm text-gold2 hover:bg-gold/20"
            >
              ⚔ Analyse matchup vs ARK EN CIEL
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
