"use client";

import { useCallback, useEffect, useState } from "react";
import { teamNoteKey } from "@/lib/notes-keys";
import { getAllTeams } from "@/lib/teams";

export default function AdminNotesPage() {
  const [secret, setSecret] = useState("");
  const [authenticated, setAuthenticated] = useState(false);
  const [teamSlug, setTeamSlug] = useState("ark-en-ciel");
  const [note, setNote] = useState("");
  const [status, setStatus] = useState("");

  const teams = getAllTeams();

  const loadNote = useCallback(async () => {
    if (!secret) return;
    const res = await fetch("/api/notes", {
      headers: { Authorization: `Bearer ${secret}` },
    });
    if (!res.ok) {
      setStatus("Mot de passe incorrect");
      setAuthenticated(false);
      return;
    }
    setAuthenticated(true);
    const data = (await res.json()) as { teams: Record<string, string> };
    setNote(data.teams[teamNoteKey(teamSlug)] ?? "");
    setStatus("");
  }, [secret, teamSlug]);

  useEffect(() => {
    if (authenticated) {
      void loadNote();
    }
  }, [authenticated, teamSlug, loadNote]);

  async function save() {
    const res = await fetch("/api/notes", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secret}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        teams: { [teamNoteKey(teamSlug)]: note },
      }),
    });
    if (res.ok) setStatus("Notes enregistrées.");
    else setStatus("Erreur lors de l'enregistrement.");
  }

  if (!authenticated) {
    return (
      <div className="mx-auto max-w-md space-y-4 rounded-xl border border-border bg-surface p-6">
        <h1 className="font-display text-xl text-gold2">Admin — Notes</h1>
        <p className="text-sm text-muted">
          Entre le mot de passe défini dans <code>ADMIN_SECRET</code>.
        </p>
        <input
          type="password"
          value={secret}
          onChange={(e) => setSecret(e.target.value)}
          placeholder="ADMIN_SECRET"
          className="w-full rounded-lg border border-border bg-bg px-3 py-2"
        />
        <button
          type="button"
          onClick={() => void loadNote()}
          className="w-full rounded-lg bg-gold/20 py-2 text-gold2"
        >
          Connexion
        </button>
        {status && <p className="text-sm text-red">{status}</p>}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="font-display text-2xl text-gold2">Notes manuelles</h1>
      <p className="text-sm text-muted">
        One-tricks tournoi, habitudes de draft, etc. Affichées sur la page matchup.
      </p>

      <label className="block text-sm text-muted">
        Équipe
        <select
          value={teamSlug}
          onChange={(e) => setTeamSlug(e.target.value)}
          className="mt-1 w-full rounded-lg border border-border bg-bg px-3 py-2"
        >
          {teams.map((t) => (
            <option key={t.slug} value={t.slug}>
              {t.n}
            </option>
          ))}
        </select>
      </label>

      <textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        rows={10}
        placeholder="Ex: Mid one-trick Ahri / Syndra. Ban Elise jungle."
        className="w-full rounded-lg border border-border bg-bg px-3 py-2 text-sm"
      />

      <button
        type="button"
        onClick={() => void save()}
        className="rounded-lg bg-gold/20 px-6 py-2 text-gold2"
      >
        Enregistrer
      </button>
      {status && <p className="text-sm text-green">{status}</p>}
    </div>
  );
}
