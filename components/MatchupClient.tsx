"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { RoleMatchupBoard } from "@/components/matchup/RoleMatchupBoard";
import { ChampChip } from "@/components/matchup/ChampChip";
import {
  formatBriefing,
  normalizeMatchupReport,
  type MatchupReport,
} from "@/lib/matchup/report";
import type { PlayerRow } from "@/lib/matchup/role-advice";
import {
  normalizePlayerStats,
} from "@/lib/riot/player-stats";
import type { Team } from "@/lib/types/team";

export function MatchupClient({
  ourTeam,
  opponent,
  initialReport,
  initialOurStats = [],
  initialOpponentStats = [],
  opponentScannedAt = null,
}: {
  ourTeam: Team;
  opponent: Team;
  initialReport: MatchupReport;
  initialOurStats?: PlayerRow[];
  initialOpponentStats?: PlayerRow[];
  opponentScannedAt?: string | null;
}) {
  const [report, setReport] = useState(() => normalizeMatchupReport(initialReport));
  const [ourStats, setOurStats] = useState<PlayerRow[]>(() =>
    initialOurStats.map((p) => normalizePlayerStats(p)),
  );
  const [opponentStats, setOpponentStats] = useState<PlayerRow[]>(() =>
    initialOpponentStats.map((p) => normalizePlayerStats(p)),
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [apiHealth, setApiHealth] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    void fetch("/api/riot/health")
      .then((r) => r.json())
      .then((d: { ok: boolean; message: string }) => setApiHealth(d))
      .catch(() => setApiHealth(null));
  }, []);

  async function syncRiot(forceLive = false) {
    setLoading(true);
    setError(null);
    try {
      const q = forceLive ? "?force=1" : "";
      const res = await fetch(`/api/team/${opponent.slug}/sync${q}`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Sync failed");
      setReport(normalizeMatchupReport(data.report));
      setOurStats((data.ourStats ?? []).map((p: PlayerRow) => normalizePlayerStats(p)));
      setOpponentStats(
        (data.opponentStats ?? []).map((p: PlayerRow) => normalizePlayerStats(p)),
      );

      const allErrors = [...(data.ourStats ?? []), ...(data.opponentStats ?? [])]
        .map((p: PlayerRow) => p.error)
        .filter((e): e is string => Boolean(e));
      if (allErrors.length > 0 && allErrors.every((e) => e.includes("Clé Riot"))) {
        setError(allErrors[0]);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur sync");
    } finally {
      setLoading(false);
    }
  }

  function copyBriefing() {
    void navigator.clipboard.writeText(formatBriefing(report));
    alert("Briefing copié !");
  }

  const topBans = report.suggestedBans.slice(0, 4);

  return (
    <div className="space-y-6 pb-12">
      <header className="relative overflow-hidden rounded-2xl border border-border bg-surface">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_20%_0%,rgba(200,155,60,0.12),transparent_50%),radial-gradient(ellipse_at_80%_0%,rgba(232,64,87,0.12),transparent_50%)]" />
        <div className="relative px-6 py-6 md:px-8">
          <p className="font-display text-xs tracking-[0.3em] text-muted uppercase">
            Analyse matchup
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="font-display text-2xl font-bold text-gold2">{ourTeam.n}</span>
            <span className="text-muted">vs</span>
            <span className="font-display text-2xl font-bold text-red">{opponent.n}</span>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => syncRiot(false)}
              disabled={loading}
              className="rounded-xl bg-gradient-to-r from-blue/80 to-blue px-4 py-2 text-sm font-semibold text-bg disabled:opacity-50"
            >
              {loading ? "⏳…" : "🔄 Recharger données"}
            </button>
            <button
              type="button"
              onClick={() => syncRiot(true)}
              disabled={loading || apiHealth?.ok === false}
              title="Appelle l'API Riot en direct (lent, rate limit)"
              className="rounded-xl border border-blue/40 px-4 py-2 text-sm text-blue disabled:opacity-50"
            >
              API live
            </button>
            <button
              type="button"
              onClick={copyBriefing}
              className="rounded-xl border border-gold/40 bg-gold/10 px-4 py-2 text-sm font-semibold text-gold2"
            >
              📋 Briefing
            </button>
            {opponent.og && (
              <a
                href={opponent.og}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-xl border border-border px-4 py-2 text-sm text-muted hover:text-text"
              >
                OP.GG
              </a>
            )}
          </div>
        </div>
      </header>

      {apiHealth && !apiHealth.ok && (
        <Alert variant="error">{apiHealth.message}</Alert>
      )}
      {error && <Alert variant="error">{error}</Alert>}
      {opponentScannedAt && (
        <Alert variant="info">
          Stats adversaire depuis le scan du{" "}
          {new Date(opponentScannedAt).toLocaleString("fr-FR")}. Pas d&apos;appel API au chargement.
          Relance <code className="text-xs">npm run scan-stats</code> pour mettre à jour.
        </Alert>
      )}
      {!report.statsAvailable && !opponentScannedAt && apiHealth?.ok && !loading && (
        <Alert variant="info">
          Lance <code className="text-xs">npm run scan-stats</code> une fois, puis recharge la page.
          Sinon bouton <strong>API live</strong> (~2 min, rate limit).
        </Alert>
      )}

      {topBans.length > 0 && (
        <section className="rounded-xl border border-red/25 bg-red/5 px-4 py-3">
          <p className="font-display text-xs tracking-widest text-red uppercase">
            Bans globaux prioritaires
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {topBans.map((b) => (
              <ChampChip key={b.champion} name={b.champion} variant="ban" />
            ))}
          </div>
        </section>
      )}

      <RoleMatchupBoard
        ourTeam={ourTeam}
        opponent={opponent}
        ourStats={ourStats}
        opponentStats={opponentStats}
      />

      {report.manualNotes && (
        <section className="rounded-2xl border border-gold/30 bg-gold/10 p-5">
          <h3 className="font-display text-sm font-bold tracking-wide text-gold2 uppercase">
            📝 Notes manuelles
          </h3>
          <p className="mt-2 whitespace-pre-wrap text-sm text-text/90">
            {report.manualNotes}
          </p>
        </section>
      )}

      <p className="text-center">
        <Link
          href={`/team/${opponent.slug}`}
          className="text-sm text-muted hover:text-gold2"
        >
          ← Fiche {opponent.n}
        </Link>
      </p>
    </div>
  );
}

function Alert({
  children,
  variant,
}: {
  children: React.ReactNode;
  variant: "error" | "info";
}) {
  const styles =
    variant === "error"
      ? "border-red/40 bg-red/10 text-red"
      : "border-blue/30 bg-blue/10 text-blue";
  return (
    <p className={`rounded-xl border px-4 py-3 text-sm ${styles}`}>{children}</p>
  );
}
