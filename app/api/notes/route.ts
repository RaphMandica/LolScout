import { NextResponse } from "next/server";
import { loadNotes, saveNotes } from "@/lib/notes";

function checkAuth(request: Request): boolean {
  const secret = process.env.ADMIN_SECRET;
  if (!secret) return false;
  const auth = request.headers.get("authorization");
  return auth === `Bearer ${secret}`;
}

export async function GET(request: Request) {
  if (!checkAuth(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const notes = await loadNotes();
  return NextResponse.json(notes);
}

export async function POST(request: Request) {
  if (!checkAuth(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = (await request.json()) as {
    teams?: Record<string, string>;
    players?: Record<string, string>;
  };
  const current = await loadNotes();
  const merged = {
    teams: { ...current.teams, ...body.teams },
    players: { ...current.players, ...body.players },
  };
  await saveNotes(merged);
  return NextResponse.json({ ok: true, notes: merged });
}
