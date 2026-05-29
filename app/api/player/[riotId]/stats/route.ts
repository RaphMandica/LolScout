import { NextResponse } from "next/server";
import { decodeRiotIdParam } from "@/lib/riot-id";
import { fetchPlayerStats } from "@/lib/riot/aggregate";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ riotId: string }> },
) {
  const { riotId: encoded } = await params;
  const riotId = decodeRiotIdParam(encoded);

  if (!process.env.RIOT_API_KEY) {
    return NextResponse.json(
      { error: "RIOT_API_KEY is not configured" },
      { status: 503 },
    );
  }

  try {
    const stats = await fetchPlayerStats(riotId);
    return NextResponse.json(stats);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to fetch stats" },
      { status: 500 },
    );
  }
}
