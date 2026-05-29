export function formatRiotError(error: unknown): string {
  const msg = error instanceof Error ? error.message : String(error);

  if (msg.includes("401") || msg.includes("Unknown apikey")) {
    return "Clé Riot API invalide ou expirée — régénère-la sur developer.riotgames.com (les clés de dev expirent toutes les 24 h).";
  }
  if (msg.includes("403")) {
    return "Clé Riot API refusée — vérifie que ton produit est bien enregistré sur le portail développeur.";
  }
  if (msg.includes("429")) {
    return "Rate limit Riot atteint — réessaie dans une minute.";
  }
  if (error instanceof Error && error.name === "RiotNotFoundError") {
    return "Compte Riot introuvable (pseudo#tag incorrect).";
  }

  return msg.replace(/^Error:\s*/, "").slice(0, 200);
}
