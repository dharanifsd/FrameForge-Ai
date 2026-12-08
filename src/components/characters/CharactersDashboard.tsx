"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  Film,
  ImageOff,
  Search,
  Sparkles,
  Users,
} from "lucide-react";
import { StatusBadge } from "@/components/characters/StatusBadge";
import { useProject } from "@/components/providers/ProjectProvider";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { computeVisualProfileCompletion } from "@/lib/characters";
import type { CharacterStatus } from "@/types/film";

type StatusFilter = "all" | CharacterStatus;

export function CharactersDashboard() {
  const { project, isHydrating } = useProject();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const characters = project.characters;
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredCharacters = characters.filter((character) => {
    const matchesStatus =
      statusFilter === "all" || character.status === statusFilter;
    const matchesQuery =
      !normalizedQuery ||
      character.name.toLowerCase().includes(normalizedQuery) ||
      character.screenplayIdentity.description
        .toLowerCase()
        .includes(normalizedQuery);
    return matchesStatus && matchesQuery;
  });

  const counts = {
    all: characters.length,
    pending: characters.filter((c) => c.status === "pending").length,
    analyzed: characters.filter((c) => c.status === "analyzed").length,
    confirmed: characters.filter((c) => c.status === "confirmed").length,
  };

  return (
    <div className="space-y-6 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.06] pb-6">
        <div>
          <Badge variant="violet">Character Intelligence</Badge>
          <h1 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            Cast & Visual Reference Profiles
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-zinc-400">
            Establish, analyze, and confirm canonical visual identities for
            every character extracted from{" "}
            <span className="font-medium text-zinc-200">
              {project.analysis?.title ?? "your screenplay"}
            </span>
            .
          </p>
        </div>

        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#16161F] px-4 py-2 text-xs font-medium text-zinc-200 transition-colors hover:border-[#8B5CF6]/40 hover:text-white"
        >
          <span>Back to Screenplay</span>
        </Link>
      </div>

      {isHydrating ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-80 animate-pulse rounded-2xl border border-white/[0.06] bg-[#111117]"
            />
          ))}
        </div>
      ) : characters.length === 0 ? (
        <Card className="px-6 py-16 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#8B5CF6]/30 bg-[#8B5CF6]/10 text-[#A78BFA]">
            <Users className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-white">
            No characters available yet
          </h2>
          <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-zinc-400">
            Analyze a screenplay in the Screenplay workspace first. Every
            extracted character will appear here automatically with their scene
            associations and continuity profile.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#8B5CF6] px-5 py-2.5 text-sm font-medium text-white shadow-sm shadow-[#8B5CF6]/25 transition-colors hover:bg-[#7C3AED]"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>Analyze a Screenplay</span>
          </Link>
        </Card>
      ) : (
        <>
          {/* Filter & Search Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-white/[0.08] bg-[#111117] p-1">
              {(["all", "pending", "analyzed", "confirmed"] as const).map(
                (tab) => {
                  const active = statusFilter === tab;
                  return (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setStatusFilter(tab)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                        active
                          ? "bg-[#8B5CF6]/20 text-violet-200"
                          : "text-zinc-400 hover:text-zinc-200"
                      }`}
                    >
                      {tab} ({counts[tab]})
                    </button>
                  );
                }
              )}
            </div>

            <div className="relative w-full sm:w-64">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter characters..."
                aria-label="Filter characters"
                className="w-full rounded-xl border border-white/[0.08] bg-[#111117] py-2 pl-9 pr-3 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-[#8B5CF6]/60 focus:outline-none"
              />
            </div>
          </div>

          {filteredCharacters.length === 0 ? (
            <Card className="p-10 text-center">
              <p className="text-sm text-zinc-300">
                No characters match the current filter.
              </p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {filteredCharacters.map((character) => {
                const completion = computeVisualProfileCompletion(character);
                const sceneCount = character.screenplayIdentity.scenes.length;

                return (
                  <Link
                    key={character.id}
                    href={`/characters/${character.id}`}
                    className="group flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111117] shadow-lg shadow-black/25 transition-all hover:border-[#8B5CF6]/45"
                  >
                    {/* Reference Thumbnail or Empty State */}
                    <div className="relative flex h-48 w-full items-center justify-center overflow-hidden border-b border-white/[0.06] bg-[#09090D] p-2">
                      {character.referenceImageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={character.referenceImageUrl}
                          alt={`${character.name} visual reference`}
                          className="block h-auto max-h-full w-auto max-w-full object-contain object-center transition-transform duration-300 group-hover:scale-[1.02]"
                        />
                      ) : (
                        <div className="flex h-full w-full flex-col items-center justify-center px-4 text-center">
                          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-dashed border-white/15 bg-[#16161F] text-zinc-500">
                            <ImageOff className="h-5 w-5" aria-hidden="true" />
                          </div>
                          <p className="mt-2.5 text-xs font-medium text-zinc-400">
                            No reference image
                          </p>
                          <p className="mt-0.5 text-[11px] text-zinc-600">
                            Open profile to upload & analyze
                          </p>
                        </div>
                      )}

                      <div className="absolute right-3 top-3">
                        <StatusBadge status={character.status} />
                      </div>
                    </div>

                    <div className="flex flex-1 flex-col p-5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h2 className="text-base font-semibold tracking-tight text-white">
                            {character.name}
                          </h2>
                          {character.screenplayIdentity.role &&
                            character.screenplayIdentity.role !==
                              "Not specified" && (
                              <p className="mt-0.5 text-xs text-violet-300/90">
                                {character.screenplayIdentity.role}
                              </p>
                            )}
                        </div>
                        <Badge variant="muted">
                          <Film className="h-3 w-3" aria-hidden="true" />
                          {sceneCount} {sceneCount === 1 ? "scene" : "scenes"}
                        </Badge>
                      </div>

                      <p className="mt-3 line-clamp-3 flex-1 text-xs leading-relaxed text-zinc-400">
                        {character.screenplayIdentity.description}
                      </p>

                      {/* Completion Bar */}
                      <div className="mt-4 border-t border-white/[0.06] pt-3.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-zinc-400">
                            Visual profile completion
                          </span>
                          <span className="font-mono font-medium text-zinc-200">
                            {completion.percentage}%
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
                          <div
                            className="h-full rounded-full bg-[#8B5CF6] transition-all"
                            style={{ width: `${completion.percentage}%` }}
                          />
                        </div>

                        <div className="mt-3.5 flex items-center justify-between text-xs font-medium text-[#A78BFA] group-hover:text-violet-200">
                          <span>Open character profile</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </div>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
