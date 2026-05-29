import { ChampChip } from "@/components/matchup/ChampChip";
import type { PlayerStats } from "@/lib/riot/player-stats";

const ROLE_META: Record<
  string,
  { label: string; color: string; border: string; bg: string }
> = {
  top: {
    label: "TOP",
    color: "text-[#d17f20]",
    border: "border-[#d17f20]/50",
    bg: "bg-[#d17f20]/10",
  },
  jungle: {
    label: "JGL",
    color: "text-[#2ecc71]",
    border: "border-[#2ecc71]/50",
    bg: "bg-[#2ecc71]/10",
  },
  mid: {
    label: "MID",
    color: "text-[#5688e5]",
    border: "border-[#5688e5]/50",
    bg: "bg-[#5688e5]/10",
  },
  adc: {
    label: "ADC",
    color: "text-[#e84057]",
    border: "border-[#e84057]/50",
    bg: "bg-[#e84057]/10",
  },
  support: {
    label: "SUP",
    color: "text-[#a855f7]",
    border: "border-[#a855f7]/50",
    bg: "bg-[#a855f7]/10",
  },
};

type PlayerRow = PlayerStats & { role: string; displayName: string };

export function PlayerStatCard({
  player,
  side,
}: {
  player: PlayerRow;
  side: "ally" | "enemy";
}) {
  const meta = ROLE_META[player.role] ?? ROLE_META.mid;
  const sideBorder =
    side === "ally" ? "border-l-gold/60" : "border-l-red/60";

  return (
    <article
      className={`overflow-hidden rounded-xl border border-border bg-bg ${sideBorder} border-l-4`}
    >
      <div className={`flex items-center justify-between gap-3 px-4 py-3 ${meta.bg}`}>
        <div className="flex items-center gap-3 min-w-0">
          <span
            className={`shrink-0 rounded-md border px-2 py-0.5 font-display text-xs font-bold tracking-widest ${meta.border} ${meta.color}`}
          >
            {meta.label}
          </span>
          <div className="min-w-0">
            <p className="truncate font-semibold text-text">{player.displayName}</p>
            {player.riotId && (
              <p className="truncate text-[11px] text-muted">{player.riotId}</p>
            )}
          </div>
        </div>
        {player.error ? (
          <span className="shrink-0 rounded-full bg-red/15 px-2 py-0.5 text-[10px] text-red">
            Erreur
          </span>
        ) : (
          <span className="shrink-0 rounded-full bg-green/15 px-2 py-0.5 text-[10px] text-green">
            OK
          </span>
        )}
      </div>

      {player.error ? (
        <p className="border-t border-border px-4 py-3 text-sm text-red">{player.error}</p>
      ) : (
        <div className="grid gap-0 sm:grid-cols-2">
          <div className="border-t border-border p-4 sm:border-r">
            <p className="font-display mb-2 text-[10px] tracking-widest text-muted uppercase">
              Maîtrise
            </p>
            <div className="flex flex-wrap gap-1.5">
              {player.mastery.length ? (
                player.mastery.slice(0, 6).map((c) => (
                  <ChampChip key={c.championId} name={c.championName} />
                ))
              ) : (
                <span className="text-xs text-muted">—</span>
              )}
            </div>
          </div>
          <div className="border-t border-border p-4">
            <p className="font-display mb-2 text-[10px] tracking-widest text-muted uppercase">
              Parties récentes
            </p>
            <div className="flex flex-wrap gap-1.5">
              {player.recent.length ? (
                player.recent.slice(0, 6).map((c) => (
                  <ChampChip
                    key={c.championId}
                    name={c.championName}
                    winRate={c.winRate}
                    games={c.games}
                  />
                ))
              ) : (
                <span className="text-xs text-muted">Aucune data ranked</span>
              )}
            </div>
          </div>
        </div>
      )}
    </article>
  );
}

export function PlayerStatsSection({
  title,
  subtitle,
  players,
  side,
}: {
  title: string;
  subtitle?: string;
  players: PlayerRow[];
  side: "ally" | "enemy";
}) {
  if (!players.length) return null;

  const accent =
    side === "ally"
      ? "border-gold/30 bg-gradient-to-br from-gold/10 to-surface"
      : "border-red/30 bg-gradient-to-br from-red/10 to-surface";

  return (
    <section className={`rounded-2xl border p-5 ${accent}`}>
      <header className="mb-4">
        <h2
          className={`font-display text-2xl font-bold tracking-wide ${side === "ally" ? "text-gold2" : "text-red"}`}
        >
          {title}
        </h2>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </header>
      <div className="space-y-3">
        {players.map((p) => (
          <PlayerStatCard key={`${p.role}-${p.displayName}`} player={p} side={side} />
        ))}
      </div>
    </section>
  );
}
