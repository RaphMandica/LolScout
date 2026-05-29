import { NextResponse } from "next/server";

export async function GET() {
  const key = process.env.RIOT_API_KEY?.trim();
  if (!key) {
    return NextResponse.json({
      ok: false,
      message: "RIOT_API_KEY manquante dans .env",
    });
  }

  try {
    const res = await fetch(
      "https://europe.api.riotgames.com/riot/account/v1/accounts/by-riot-id/Elaster/EUW23",
      { headers: { "X-Riot-Token": key }, cache: "no-store" },
    );
    if (res.status === 401) {
      return NextResponse.json({
        ok: false,
        message:
          "Clé Riot invalide ou expirée — régénère-la sur developer.riotgames.com (clés de dev : 24 h).",
      });
    }
    if (res.status === 404) {
      return NextResponse.json({ ok: true, message: "Clé Riot valide." });
    }
    if (!res.ok) {
      return NextResponse.json({
        ok: false,
        message: `Riot API répond ${res.status}`,
      });
    }
    return NextResponse.json({ ok: true, message: "Clé Riot valide." });
  } catch (e) {
    return NextResponse.json({
      ok: false,
      message: e instanceof Error ? e.message : "Erreur réseau",
    });
  }
}
