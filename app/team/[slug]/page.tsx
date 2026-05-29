import { notFound } from "next/navigation";
import { TeamCard } from "@/components/TeamCard";
import { getAllTeams, getTeamBySlug } from "@/lib/teams";

export function generateStaticParams() {
  return getAllTeams().map((t) => ({ slug: t.slug }));
}

export default async function TeamPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const team = getTeamBySlug(getAllTeams(), slug);
  if (!team) notFound();

  return <TeamCard team={team} />;
}
