import type { Roster } from "@/lib/types/team";

const ROLES = [
  { key: "top" as const, label: "TOPLANER", icon: "🛡️", cls: "role-top" },
  { key: "jungle" as const, label: "JUNGLER", icon: "🌿", cls: "role-jgl" },
  { key: "mid" as const, label: "MIDLANER", icon: "⚡", cls: "role-mid" },
  { key: "adc" as const, label: "ADC", icon: "🏹", cls: "role-adc" },
  { key: "support" as const, label: "SUPPORT", icon: "💫", cls: "role-sup" },
];

export function RosterGrid({ roster }: { roster: Roster }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
      {ROLES.map((r) => (
        <div
          key={r.key}
          className={`rounded-lg border bg-bg p-4 text-center ${r.cls}`}
        >
          <div className="text-2xl">{r.icon}</div>
          <div className="mt-1 font-display text-[10px] tracking-widest text-muted">
            {r.label}
          </div>
          <div className="mt-2 text-sm font-semibold">
            {roster[r.key] ?? "—"}
          </div>
        </div>
      ))}
    </div>
  );
}
