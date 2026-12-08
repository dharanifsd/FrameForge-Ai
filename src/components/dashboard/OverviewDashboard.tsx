"use client";

import Link from "next/link";
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  Database,
  FileText,
  Film,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { StatusBadge } from "@/components/characters/StatusBadge";
import { useProject } from "@/components/providers/ProjectProvider";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { StatTile } from "@/components/ui/StatTile";
import { computeVisualProfileCompletion } from "@/lib/characters";

export function OverviewDashboard() {
  const { project, storageInfo, isHydrating } = useProject();
  const { analysis, stats, characters } = project;

  const pendingCount = characters.filter((c) => c.status === "pending").length;
  const analyzedCount = characters.filter((c) => c.status === "analyzed").length;
  const confirmedCount = characters.filter(
    (c) => c.status === "confirmed"
  ).length;

  return (
    <div className="space-y-8 py-8">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/[0.06] pb-6">
        <div>
          <Badge variant="violet">Studio Overview</Badge>
          <h1 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            {analysis ? analysis.title : "FrameForge Production Hub"}
          </h1>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-zinc-400">
            {analysis
              ? analysis.logline
              : "Analyze a screenplay to extract characters, scenes, and shot compositions, then build confirmed visual references for every cast member."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#16161F] px-4 py-2 text-xs font-medium text-zinc-200 transition-colors hover:border-[#8B5CF6]/40 hover:text-white"
          >
            <FileText className="h-3.5 w-3.5 text-[#A78BFA]" aria-hidden="true" />
            <span>Screenplay Engine</span>
          </Link>
          <Link
            href="/characters"
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#16161F] px-4 py-2 text-xs font-medium text-zinc-200 transition-colors hover:border-[#8B5CF6]/40 hover:text-white"
          >
            <Users className="h-3.5 w-3.5 text-[#A78BFA]" aria-hidden="true" />
            <span>Manage Characters</span>
          </Link>
          <Link
            href="/storyboard"
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#16161F] px-4 py-2 text-xs font-medium text-zinc-200 transition-colors hover:border-[#8B5CF6]/40 hover:text-white"
          >
            <Film className="h-3.5 w-3.5 text-[#A78BFA]" aria-hidden="true" />
            <span>Open Storyboard</span>
          </Link>
          <Link
            href="/continuity"
            className="inline-flex items-center gap-2 rounded-xl bg-[#8B5CF6] px-4 py-2 text-xs font-medium text-white shadow-sm shadow-[#8B5CF6]/25 transition-colors hover:bg-[#7C3AED]"
          >
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Continuity Guardian</span>
          </Link>
        </div>
      </div>

      {isHydrating ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((item) => (
            <div
              key={item}
              className="h-24 animate-pulse rounded-xl border border-white/[0.06] bg-[#111117]"
            />
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatTile
              label="Characters"
              value={characters.length}
              icon={Users}
            />
            <StatTile
              label="Confirmed Profiles"
              value={confirmedCount}
              icon={CheckCircle2}
            />
            <StatTile
              label="Scenes"
              value={stats?.sceneCount ?? 0}
              icon={Film}
            />
            <StatTile
              label="Shots"
              value={stats?.shotCount ?? 0}
              icon={Camera}
            />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <Card className="p-5 lg:col-span-8">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-white">
                    Character Visual Readiness
                  </h2>
                  <p className="mt-0.5 text-xs text-zinc-400">
                    Track screenplay extraction, reference image analysis, and
                    director-confirmed identity profiles.
                  </p>
                </div>
                {characters.length > 0 && (
                  <Link
                    href="/characters"
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#A78BFA] hover:text-violet-200"
                  >
                    <span>View all</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                )}
              </div>

              {characters.length === 0 ? (
                <div className="mt-6 rounded-xl border border-dashed border-white/10 bg-[#09090D]/60 p-8 text-center">
                  <Sparkles
                    className="mx-auto h-6 w-6 text-[#A78BFA]"
                    aria-hidden="true"
                  />
                  <p className="mt-3 text-sm font-medium text-white">
                    No characters extracted yet
                  </p>
                  <p className="mt-1 text-xs text-zinc-400">
                    Run screenplay analysis first to populate canonical
                    character profiles.
                  </p>
                  <Link
                    href="/"
                    className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#8B5CF6] px-4 py-2 text-xs font-medium text-white hover:bg-[#7C3AED]"
                  >
                    <span>Go to Screenplay Editor</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              ) : (
                <div className="mt-5 space-y-3">
                  {characters.map((character) => {
                    const completion = computeVisualProfileCompletion(character);
                    return (
                      <Link
                        key={character.id}
                        href={`/characters/${character.id}`}
                        className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/[0.07] bg-[#16161F]/70 p-3.5 transition-colors hover:border-[#8B5CF6]/40"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          {character.referenceImageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={character.referenceImageUrl}
                              alt={`${character.name} reference`}
                              className="h-11 w-11 shrink-0 rounded-lg border border-white/10 bg-[#09090D] p-0.5 object-contain"
                            />
                          ) : (
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#09090D] text-zinc-500">
                              <Users className="h-4 w-4" aria-hidden="true" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-white">
                              {character.name}
                            </p>
                            <p className="text-xs text-zinc-400">
                              {character.screenplayIdentity.scenes.length}{" "}
                              {character.screenplayIdentity.scenes.length === 1
                                ? "scene"
                                : "scenes"}{" "}
                              · {completion.percentage}% visual profile
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <StatusBadge status={character.status} />
                          <ArrowRight
                            className="h-4 w-4 text-zinc-500"
                            aria-hidden="true"
                          />
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </Card>

            <div className="space-y-4 lg:col-span-4">
              <Card className="p-5">
                <h2 className="text-sm font-semibold text-white">
                  Pipeline Breakdown
                </h2>
                <dl className="mt-4 space-y-3 text-xs">
                  <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
                    <dt className="text-zinc-400">Pending reference</dt>
                    <dd className="font-mono font-semibold text-zinc-200">
                      {pendingCount}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
                    <dt className="text-zinc-400">AI analyzed</dt>
                    <dd className="font-mono font-semibold text-violet-300">
                      {analyzedCount}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-zinc-400">Director confirmed</dt>
                    <dd className="font-mono font-semibold text-emerald-300">
                      {confirmedCount}
                    </dd>
                  </div>
                </dl>
              </Card>

              <Card className="p-5">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  <Database
                    className="h-3.5 w-3.5 text-[#A78BFA]"
                    aria-hidden="true"
                  />
                  <span>Persistence Status</span>
                </div>
                <p className="mt-2.5 text-xs leading-relaxed text-zinc-300">
                  {storageInfo?.note ??
                    "Checking active storage configuration..."}
                </p>
              </Card>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
