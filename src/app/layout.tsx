import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Reelwright — open-source planning studio for vertical story reels",
  description:
    "Plan scene-by-scene storyboards, score your first three seconds against transparent rules, and run a pre-publish checklist. MIT licensed, no API keys, no paid services.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-950 text-slate-100 antialiased">
        <div className="pointer-events-none fixed inset-x-0 top-0 h-72 bg-[radial-gradient(60%_100%_at_50%_0%,rgba(56,189,248,0.16),transparent)]" />
        <header className="relative border-b border-white/10">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-4">
            <Link href="/" className="group flex items-center gap-3">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-sky-400 to-emerald-400 text-base font-black text-slate-950">
                R
              </span>
              <span className="leading-tight">
                <span className="block text-sm font-semibold tracking-tight">Reelwright</span>
                <span className="block text-[11px] text-slate-400">vertical story reel studio</span>
              </span>
            </Link>
            <nav className="flex items-center gap-1 text-sm">
              <Link className="rounded-lg px-3 py-1.5 text-slate-300 transition hover:bg-white/5 hover:text-white" href="/">
                Projects
              </Link>
              <Link className="rounded-lg px-3 py-1.5 text-slate-300 transition hover:bg-white/5 hover:text-white" href="/docs">
                Design doc
              </Link>
              <Link className="rounded-lg px-3 py-1.5 text-slate-300 transition hover:bg-white/5 hover:text-white" href="/docs#roadmap">
                Roadmap
              </Link>
            </nav>
          </div>
        </header>
        <main className="relative mx-auto max-w-6xl px-6 py-8">{children}</main>
        <footer className="relative border-t border-white/10 py-6 text-center text-xs text-slate-500">
          Reelwright · MIT licensed · local-first data · no analytics, no API keys
        </footer>
      </body>
    </html>
  );
}
