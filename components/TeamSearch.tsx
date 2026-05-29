"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { normalize } from "@/lib/teams/search";
import type { Team } from "@/lib/types/team";

export function TeamSearch({ teams }: { teams: Team[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [matches, setMatches] = useState<Team[]>([]);
  const wrapRef = useRef<HTMLDivElement>(null);

  const updateMatches = useCallback(
    (q: string) => {
      const norm = normalize(q);
      if (!norm) {
        setMatches([]);
        return;
      }
      setMatches(
        teams.filter((t) => normalize(t.n).includes(norm)).slice(0, 12),
      );
    },
    [teams],
  );

  useEffect(() => {
    updateMatches(query);
  }, [query, updateMatches]);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  function selectTeam(team: Team) {
    setQuery(team.n);
    setOpen(false);
    router.push(`/team/${team.slug}`);
  }

  return (
    <div ref={wrapRef} className="relative">
      <label className="font-display mb-2 block text-xs tracking-widest text-muted uppercase">
        🔍 Chercher une équipe adverse
      </label>
      <input
        type="text"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        placeholder="Nom d'équipe (ex: Arrakis, KOMAÏ, THG...)"
        autoComplete="off"
        className="w-full rounded-lg border border-border bg-bg px-4 py-3.5 pr-12 text-base outline-none focus:border-gold"
      />
      <span className="pointer-events-none absolute right-4 top-[42px] text-muted">
        ⌕
      </span>
      {open && matches.length > 0 && (
        <ul className="absolute z-50 mt-1 max-h-72 w-full overflow-y-auto rounded-lg border border-border bg-surface2 shadow-xl">
          {matches.map((t) => (
            <li key={t.slug}>
              <button
                type="button"
                onClick={() => selectTeam(t)}
                className="flex w-full items-center justify-between px-4 py-2.5 text-left text-sm hover:bg-surface"
              >
                <span>{t.n}</span>
                <span className="rounded-full bg-gold/15 px-2 py-0.5 text-[11px] text-gold">
                  {t.tc} TC
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
