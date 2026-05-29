export function ChampChip({
  name,
  winRate,
  games,
  variant = "default",
}: {
  name: string;
  winRate?: number;
  games?: number;
  variant?: "default" | "ban" | "pick" | "threat";
}) {
  const wrColor =
    winRate === undefined
      ? "text-text"
      : winRate >= 55
        ? "text-green"
        : winRate < 45
          ? "text-red"
          : "text-text";

  const border =
    variant === "ban"
      ? "border-red/40 bg-red/10"
      : variant === "pick"
        ? "border-green/40 bg-green/10"
        : variant === "threat"
          ? "border-gold/40 bg-gold/10"
          : "border-border bg-bg";

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs ${border}`}
    >
      <span className="font-semibold text-text">{name}</span>
      {winRate !== undefined && (
        <span className={`font-display font-bold ${wrColor}`}>{winRate}%</span>
      )}
      {games !== undefined && (
        <span className="text-[10px] text-muted">{games}g</span>
      )}
    </span>
  );
}
