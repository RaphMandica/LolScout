const VARIANTS = {
  ban: {
    accent: "from-red/20 to-transparent",
    border: "border-red/30",
    icon: "🎯",
    titleColor: "text-red",
  },
  pick: {
    accent: "from-green/20 to-transparent",
    border: "border-green/30",
    icon: "✅",
    titleColor: "text-green",
  },
  threat: {
    accent: "from-gold/25 to-transparent",
    border: "border-gold/30",
    icon: "⚠",
    titleColor: "text-gold2",
  },
  strength: {
    accent: "from-blue/20 to-transparent",
    border: "border-blue/30",
    icon: "💪",
    titleColor: "text-blue",
  },
  weakness: {
    accent: "from-purple-500/15 to-transparent",
    border: "border-purple-500/30",
    icon: "🩹",
    titleColor: "text-purple-300",
  },
  tip: {
    accent: "from-gold/15 to-transparent",
    border: "border-gold/20",
    icon: "💡",
    titleColor: "text-gold2",
  },
} as const;

export function InsightCard({
  variant,
  title,
  empty,
  children,
  className = "",
}: {
  variant: keyof typeof VARIANTS;
  title: string;
  empty?: string;
  children: React.ReactNode;
  className?: string;
}) {
  const v = VARIANTS[variant];
  const isEmpty =
    !children ||
    (Array.isArray(children) && children.length === 0);

  return (
    <section
      className={`overflow-hidden rounded-2xl border bg-surface ${v.border} ${className}`}
    >
      <div className={`bg-gradient-to-r ${v.accent} px-5 py-4`}>
        <h3
          className={`font-display flex items-center gap-2 text-lg font-bold tracking-wide uppercase ${v.titleColor}`}
        >
          <span className="text-xl">{v.icon}</span>
          {title}
        </h3>
      </div>
      <div className="p-5">
        {isEmpty ? (
          <p className="text-sm leading-relaxed text-muted">{empty}</p>
        ) : (
          <div className="space-y-3">{children}</div>
        )}
      </div>
    </section>
  );
}

export function BanRow({
  champion,
  reason,
  priority,
}: {
  champion: string;
  reason: string;
  priority: number;
}) {
  return (
    <div className="flex gap-3 rounded-xl border border-border/80 bg-bg/80 p-4">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-red/15 font-display text-lg font-bold text-red">
        {Math.min(priority, 99)}
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-display text-xl font-bold text-gold2">{champion}</p>
        <p className="mt-1 text-sm leading-relaxed text-muted">{reason}</p>
      </div>
    </div>
  );
}

export function PickRow({
  champion,
  role,
  reason,
}: {
  champion: string;
  role: string;
  reason: string;
}) {
  return (
    <div className="rounded-xl border border-border/80 bg-bg/80 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-display text-xl font-bold text-green">{champion}</span>
        <span className="rounded-full bg-surface2 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-muted uppercase">
          {role}
        </span>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-muted">{reason}</p>
    </div>
  );
}

export function ThreatRow({
  player,
  role,
  reason,
  champs,
}: {
  player: string;
  role: string;
  reason: string;
  champs: { name: string; winRate: number }[];
}) {
  return (
    <div className="rounded-xl border border-gold/20 bg-bg/80 p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-semibold text-text">
          {player}
          <span className="ml-2 text-xs font-normal text-muted uppercase">
            {role}
          </span>
        </p>
        <span className="text-xs text-gold">{reason}</span>
      </div>
      {champs.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {champs.map((c) => (
            <span
              key={c.name}
              className="rounded-md border border-gold/25 bg-gold/10 px-2 py-0.5 text-xs"
            >
              {c.name}{" "}
              <span className="font-bold text-gold2">{c.winRate}%</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
