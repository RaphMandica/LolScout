"use client";

import { useMemo, useState } from "react";
import { ChampChip } from "@/components/matchup/ChampChip";
import {
  getRoleAdvice,
  indexPlayersByRole,
  ROLE_ORDER,
  type PlayerRow,
  type RoleAdvice,
  type RoleKey,
} from "@/lib/matchup/role-advice";
import { MATCH_HISTORY_LABEL } from "@/config/riot-match-history";
import type { Team } from "@/lib/types/team";

export function RoleMatchupBoard({
  ourTeam,
  opponent,
  ourStats,
  opponentStats,
}: {
  ourTeam: Team;
  opponent: Team;
  ourStats: PlayerRow[];
  opponentStats: PlayerRow[];
}) {
  const [selectedRole, setSelectedRole] = useState<RoleKey | null>("jungle");

  const ourByRole = useMemo(() => indexPlayersByRole(ourStats), [ourStats]);
  const oppByRole = useMemo(() => indexPlayersByRole(opponentStats), [opponentStats]);

  const selectedAdvice = useMemo(() => {
    if (!selectedRole) return null;
    return getRoleAdvice(
      selectedRole,
      ourTeam,
      opponent,
      ourByRole[selectedRole],
      oppByRole[selectedRole],
    );
  }, [selectedRole, ourTeam, opponent, ourByRole, oppByRole]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold tracking-wide text-gold2 uppercase">
            Matchups par rôle
          </h2>
          <p className="mt-1 text-sm text-muted">
            Clique sur un joueur adverse pour voir bans, picks et pool.
            Les chiffres « g » = parties dans {MATCH_HISTORY_LABEL} (pas toute la saison).
          </p>
        </div>
        <div className="flex gap-4 text-xs text-muted">
          <span>
            <span className="inline-block h-2 w-2 rounded-full bg-gold/80" /> Toi
          </span>
          <span>
            <span className="inline-block h-2 w-2 rounded-full bg-red/80" /> Adversaire
          </span>
        </div>
      </div>

      <div className="space-y-3">
        {ROLE_ORDER.map((meta) => {
          const our = ourByRole[meta.key];
          const opp = oppByRole[meta.key];
          const advice = getRoleAdvice(meta.key, ourTeam, opponent, our, opp);
          const isSelected = selectedRole === meta.key;

          return (
            <div
              key={meta.key}
              className={`rounded-2xl border transition-all ${
                isSelected
                  ? "border-gold/40 bg-surface shadow-[0_0_0_1px_rgba(200,155,60,0.15)]"
                  : "border-border bg-surface/80"
              }`}
            >
              <div className="grid items-stretch gap-0 md:grid-cols-[1fr_auto_1fr]">
                <PlayerLaneCard
                  side="ally"
                  meta={meta}
                  name={advice.ourName}
                  player={our}
                />

                <div
                  className={`flex flex-col items-center justify-center border-y border-border px-4 py-3 md:border-x md:border-y-0 ${meta.bg}`}
                >
                  <span className="text-2xl">{meta.icon}</span>
                  <span
                    className={`font-display mt-1 text-xs font-bold tracking-widest ${meta.color}`}
                  >
                    {meta.short}
                  </span>
                  <span className="mt-2 font-display text-lg font-bold text-muted/80">
                    VS
                  </span>
                </div>

                <PlayerLaneCard
                  side="enemy"
                  meta={meta}
                  name={advice.opponentName}
                  player={opp}
                  threatLevel={advice.threatLevel}
                  selected={isSelected}
                  onSelect={() =>
                    setSelectedRole((r) => (r === meta.key ? null : meta.key))
                  }
                />
              </div>
            </div>
          );
        })}
      </div>

      {selectedAdvice && selectedRole && (
        <RoleAdvicePanel
          advice={selectedAdvice}
          meta={ROLE_ORDER.find((r) => r.key === selectedRole)!}
          onClose={() => setSelectedRole(null)}
        />
      )}
    </div>
  );
}

function PlayerLaneCard({
  side,
  meta,
  name,
  player,
  threatLevel,
  selected,
  onSelect,
}: {
  side: "ally" | "enemy";
  meta: (typeof ROLE_ORDER)[number];
  name: string;
  player?: PlayerRow;
  threatLevel?: RoleAdvice["threatLevel"];
  selected?: boolean;
  onSelect?: () => void;
}) {
  const isEnemy = side === "enemy";
  const border = isEnemy
    ? selected
      ? "ring-2 ring-red/60"
      : "hover:ring-1 hover:ring-red/40"
    : "";
  const accent = isEnemy ? "text-red" : "text-gold2";

  const content = (
    <>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className={`font-display text-[10px] tracking-widest uppercase ${meta.color}`}>
            {isEnemy ? meta.label : `Notre ${meta.label.toLowerCase()}`}
          </p>
          <p className={`truncate font-display text-lg font-bold ${accent}`}>{name}</p>
          {player?.riotId && (
            <p className="truncate text-[11px] text-muted">{player.riotId}</p>
          )}
        </div>
        {isEnemy && threatLevel && threatLevel !== "low" && (
          <ThreatBadge level={threatLevel} />
        )}
        {isEnemy && (
          <span className="shrink-0 text-[10px] text-muted">
            {selected ? "▲" : "▼"} détail
          </span>
        )}
      </div>

      <div className="mt-3 flex min-h-[28px] flex-wrap gap-1.5">
        {player && !player.error && player.recent.length > 0 ? (
          player.recent.slice(0, 4).map((c) => (
            <ChampChip
              key={c.championId}
              name={c.championName}
              winRate={c.winRate}
              games={c.games}
              variant={isEnemy ? "threat" : "default"}
            />
          ))
        ) : (
          <span className="text-xs text-muted">
            {player?.error ? "Pas de data" : "Sync Riot pour le pool"}
          </span>
        )}
      </div>
      {player && !player.error && player.recentSampleSize ? (
        <p className="mt-2 text-[10px] text-muted">
          {player.recentSampleSize} dernières parties analysées (EUW, toutes files)
        </p>
      ) : null}
    </>
  );

  if (isEnemy && onSelect) {
    return (
      <button
        type="button"
        onClick={onSelect}
        className={`w-full cursor-pointer rounded-2xl p-4 text-left transition ${border} ${selected ? "bg-red/5" : "hover:bg-red/5"}`}
      >
        {content}
      </button>
    );
  }

  return <div className={`p-4 ${isEnemy ? "" : "md:rounded-l-2xl"}`}>{content}</div>;
}

function ThreatBadge({ level }: { level: "medium" | "high" }) {
  return (
    <span
      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
        level === "high"
          ? "bg-red/20 text-red"
          : "bg-gold/20 text-gold2"
      }`}
    >
      {level === "high" ? "Danger" : "Vigilance"}
    </span>
  );
}

function RoleAdvicePanel({
  advice,
  meta,
  onClose,
}: {
  advice: RoleAdvice;
  meta: (typeof ROLE_ORDER)[number];
  onClose: () => void;
}) {
  return (
    <section
      className={`overflow-hidden rounded-2xl border ${meta.border} bg-surface animate-in fade-in slide-in-from-bottom-2`}
    >
      <div className={`flex flex-wrap items-center justify-between gap-3 px-5 py-4 ${meta.bg}`}>
        <div>
          <p className="font-display text-xs tracking-widest text-muted uppercase">
            Conseils draft — {meta.label}
          </p>
          <h3 className="font-display mt-1 text-2xl font-bold text-text">
            <span className="text-gold2">{advice.ourName}</span>
            <span className="mx-2 text-muted">vs</span>
            <span className="text-red">{advice.opponentName}</span>
          </h3>
          {advice.recentSampleSize ? (
            <p className="mt-1 text-xs text-muted">
              Stats pool : {advice.recentSampleSize} dernières parties Riot (pas OP.GG saison)
            </p>
          ) : null}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-border px-3 py-1.5 text-xs text-muted hover:text-text"
        >
          Fermer
        </button>
      </div>

      <div className="grid gap-5 p-5 lg:grid-cols-2">
        <AdviceBlock
          title="🎯 Bans ciblés"
          empty="Aucun ban évident — pool large ou peu de games"
        >
          {advice.recommendedBans.map((c) => (
            <RecRow key={c.champion} rec={c} variant="ban" />
          ))}
        </AdviceBlock>

        <AdviceBlock
          title="✅ Picks recommandés"
          empty="Sync Riot pour des picks basés sur ton pool"
        >
          {advice.recommendedPicks.map((c) => (
            <RecRow key={c.champion} rec={c} variant="pick" />
          ))}
        </AdviceBlock>

        <AdviceBlock
          title="⚠ Pool adverse"
          empty="Pas de stats ranked"
        >
          {advice.opponentPool.map((c) => (
            <RecRow key={c.champion} rec={c} variant="threat" />
          ))}
        </AdviceBlock>

        <AdviceBlock
          title="⛔ Éviter (il est fort dessus)"
          empty="Rien de flagrant"
        >
          {advice.avoidPicking.map((c) => (
            <RecRow key={c.champion} rec={c} variant="default" />
          ))}
        </AdviceBlock>
      </div>

      {advice.tips.length > 0 && (
        <div className="border-t border-border bg-bg/50 px-5 py-4">
          <p className="font-display mb-2 text-xs tracking-widest text-gold uppercase">
            💡 Stratégie lane
          </p>
          <ul className="space-y-2">
            {advice.tips.map((t, i) => (
              <li key={i} className="flex gap-2 text-sm text-text/90">
                <span className="text-gold">•</span>
                {t}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function AdviceBlock({
  title,
  empty,
  children,
}: {
  title: string;
  empty: string;
  children: React.ReactNode;
}) {
  const isEmpty = !children || (Array.isArray(children) && children.length === 0);

  return (
    <div className="rounded-xl border border-border/80 bg-bg/60 p-4">
      <h4 className="font-display text-sm font-bold tracking-wide text-text uppercase">
        {title}
      </h4>
      <div className="mt-3 space-y-2">
        {isEmpty ? (
          <p className="text-xs text-muted">{empty}</p>
        ) : (
          children
        )}
      </div>
    </div>
  );
}

function RecRow({
  rec,
  variant,
}: {
  rec: { champion: string; winRate: number; games: number; reason: string };
  variant: "ban" | "pick" | "threat" | "default";
}) {
  const titleColor =
    variant === "ban"
      ? "text-red"
      : variant === "pick"
        ? "text-green"
        : variant === "threat"
          ? "text-gold2"
          : "text-text";

  return (
    <div className="flex items-start justify-between gap-3 rounded-lg border border-border/60 bg-surface px-3 py-2">
      <div className="min-w-0">
        <p className={`font-display font-bold ${titleColor}`}>{rec.champion}</p>
        <p className="mt-0.5 text-xs text-muted">{rec.reason}</p>
      </div>
      {rec.games > 0 && (
        <span className="shrink-0 text-xs font-bold text-muted">
          {rec.winRate}% · {rec.games}g
        </span>
      )}
    </div>
  );
}
