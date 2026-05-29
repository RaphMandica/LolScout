import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "LoL Scout — ARK EN CIEL",
  description: "Scouting tool pour équipes amateurs League of Legends",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr">
      <body className="antialiased">
        <header className="border-b border-border bg-gradient-to-br from-[#0d1021] to-[#161b30] px-6 py-5 md:px-8">
          <div className="mx-auto flex max-w-6xl items-center gap-4">
            <div
              className="flex h-10 w-10 items-center justify-center bg-gradient-to-br from-gold to-gold2 text-xl"
              style={{
                clipPath:
                  "polygon(50% 0%, 93% 25%, 93% 75%, 50% 100%, 7% 75%, 7% 25%)",
              }}
            >
              ⚔
            </div>
            <div className="flex-1">
              <Link href="/">
                <h1 className="font-display text-2xl font-bold uppercase tracking-widest text-gold2">
                  LoL Scout
                </h1>
              </Link>
              <p className="text-xs tracking-wide text-muted">
                ARK EN CIEL — Scouting amateur EUW
              </p>
            </div>
            <nav className="flex gap-3 text-sm">
              <Link href="/" className="text-muted hover:text-gold2">
                Accueil
              </Link>
              <Link href="/admin/notes" className="text-muted hover:text-gold2">
                Notes
              </Link>
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-6 py-6 md:px-8">{children}</main>
        <footer className="border-t border-border px-6 py-4 text-center text-xs text-muted">
          LoL Scout n&apos;est pas approuvé par Riot Games et ne reflète pas les
          opinions de Riot Games ou de toute personne impliquée dans la
          production ou la gestion de League of Legends.
        </footer>
      </body>
    </html>
  );
}
