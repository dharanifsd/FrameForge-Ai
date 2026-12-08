"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import {
  Clapperboard,
  FileText,
  Film,
  LayoutDashboard,
  ShieldCheck,
  Users,
} from "lucide-react";
import { useProject } from "@/components/providers/ProjectProvider";

function HeaderNav() {
  const pathname = usePathname();
  const { project } = useProject();
  const characterCount = project.characters.length;

  const isOverview = pathname === "/overview";
  const isScreenplay = pathname === "/";
  const isCharacters = pathname.startsWith("/characters");
  const isStoryboard = pathname.startsWith("/storyboard");
  const isContinuity = pathname.startsWith("/continuity");
  const storyboardShotCount = Object.values(project.storyboards ?? {}).reduce(
    (sum, sb) => sum + sb.shots.length,
    0
  );
  const continuityReportCount = (project.continuityReports ?? []).length;

  return (
    <nav
      aria-label="Workspace navigation"
      className="flex flex-wrap items-center gap-1.5"
    >
      <Link
        href="/overview"
        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
          isOverview
            ? "border-[#8B5CF6]/40 bg-[#8B5CF6]/15 text-violet-200"
            : "border-transparent text-zinc-400 hover:border-white/10 hover:bg-white/[0.04] hover:text-zinc-200"
        }`}
      >
        <LayoutDashboard className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Overview</span>
      </Link>

      <Link
        href="/"
        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
          isScreenplay
            ? "border-[#8B5CF6]/40 bg-[#8B5CF6]/15 text-violet-200"
            : "border-transparent text-zinc-400 hover:border-white/10 hover:bg-white/[0.04] hover:text-zinc-200"
        }`}
      >
        <FileText className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Screenplay</span>
      </Link>

      <Link
        href="/characters"
        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
          isCharacters
            ? "border-[#8B5CF6]/40 bg-[#8B5CF6]/15 text-violet-200"
            : "border-transparent text-zinc-400 hover:border-white/10 hover:bg-white/[0.04] hover:text-zinc-200"
        }`}
      >
        <Users className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Characters</span>
        {characterCount > 0 && (
          <span className="rounded-full bg-white/10 px-1.5 py-0.2 font-mono text-[10px] text-zinc-200">
            {characterCount}
          </span>
        )}
      </Link>

      <Link
        href="/storyboard"
        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
          isStoryboard
            ? "border-[#8B5CF6]/40 bg-[#8B5CF6]/15 text-violet-200"
            : "border-transparent text-zinc-400 hover:border-white/10 hover:bg-white/[0.04] hover:text-zinc-200"
        }`}
      >
        <Film className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Storyboard</span>
        {storyboardShotCount > 0 && (
          <span className="rounded-full bg-white/10 px-1.5 py-0.2 font-mono text-[10px] text-zinc-200">
            {storyboardShotCount}
          </span>
        )}
      </Link>

      <Link
        href="/continuity"
        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
          isContinuity
            ? "border-[#8B5CF6]/40 bg-[#8B5CF6]/15 text-violet-200"
            : "border-transparent text-zinc-400 hover:border-white/10 hover:bg-white/[0.04] hover:text-zinc-200"
        }`}
      >
        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Continuity Guardian</span>
        {continuityReportCount > 0 && (
          <span className="rounded-full bg-white/10 px-1.5 py-0.2 font-mono text-[10px] text-zinc-200">
            {continuityReportCount}
          </span>
        )}
      </Link>
    </nav>
  );
}

export function Header() {
  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#09090D]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3.5 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
        <div className="flex items-center justify-between gap-4">
          <Link href="/" className="group flex items-center gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#8B5CF6]/40 bg-[#8B5CF6]/15 shadow-sm shadow-[#8B5CF6]/10 transition-colors group-hover:bg-[#8B5CF6]/25">
              <Clapperboard
                className="h-5 w-5 text-[#A78BFA]"
                aria-hidden="true"
              />
            </div>
            <div>
              <span className="text-sm font-semibold tracking-[0.18em] text-white">
                FRAMEFORGE AI
              </span>
              <p className="text-xs text-zinc-400">
                From screenplay to production-ready visual blueprint.
              </p>
            </div>
          </Link>
        </div>

        <Suspense
          fallback={
            <div className="h-8 w-80 animate-pulse rounded-lg bg-white/[0.04]" />
          }
        >
          <HeaderNav />
        </Suspense>
      </div>
    </header>
  );
}
