"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  Camera,
  ChevronDown,
  ChevronUp,
  Clock,
  Clapperboard,
  Film,
  Layers,
  MapPin,
  Move,
  Sparkles,
  User,
  Users,
  Video,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { StatTile } from "@/components/ui/StatTile";
import type {
  AnalysisSummaryStats,
  CharacterProfile,
  SceneBreakdown,
  ScreenplayAnalysis,
  ScreenplayCharacter,
} from "@/types/film";

interface ProductionIntelligenceProps {
  analysis: ScreenplayAnalysis | null;
  stats: AnalysisSummaryStats | null;
  model: string | null;
  canonicalCharacters?: CharacterProfile[];
  isLoading: boolean;
}

function isNotSpecified(value: string): boolean {
  return value.trim().toLowerCase() === "not specified";
}

function CharacterCard({
  character,
  canonicalId,
}: {
  character: ScreenplayCharacter;
  canonicalId?: string;
}) {
  const { hair, clothing, accessories } = character.visual_attributes;

  return (
    <div className="rounded-xl border border-white/[0.08] bg-[#16161F]/70 p-4 transition-colors hover:border-white/15">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#8B5CF6]/30 bg-[#8B5CF6]/15 text-[#A78BFA]">
            <User className="h-4 w-4" aria-hidden="true" />
          </div>
          <h4 className="text-sm font-semibold tracking-wide text-white">
            {character.name}
          </h4>
        </div>
        {canonicalId && (
          <Link
            href={`/characters/${canonicalId}`}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#8B5CF6]/30 bg-[#8B5CF6]/10 px-2.5 py-1 text-[11px] font-medium text-violet-300 transition-colors hover:bg-[#8B5CF6]/20 hover:text-white"
          >
            <span>Profile</span>
            <ArrowRight className="h-3 w-3" aria-hidden="true" />
          </Link>
        )}
      </div>

      <p className="mt-2.5 text-xs leading-relaxed text-zinc-300">
        {character.description}
      </p>

      <dl className="mt-3.5 space-y-2 border-t border-white/[0.06] pt-3 text-xs">
        <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-2">
          <dt className="w-24 shrink-0 font-medium text-zinc-500">Hair</dt>
          <dd
            className={
              isNotSpecified(hair) ? "italic text-zinc-500" : "text-zinc-200"
            }
          >
            {hair}
          </dd>
        </div>
        <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-2">
          <dt className="w-24 shrink-0 font-medium text-zinc-500">Clothing</dt>
          <dd
            className={
              isNotSpecified(clothing)
                ? "italic text-zinc-500"
                : "text-zinc-200"
            }
          >
            {clothing}
          </dd>
        </div>
        <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:gap-2">
          <dt className="w-24 shrink-0 font-medium text-zinc-500">
            Accessories
          </dt>
          <dd className="flex flex-wrap gap-1.5">
            {accessories.length > 0 ? (
              accessories.map((item, idx) => (
                <Badge key={`${item}-${idx}`} variant="default">
                  {item}
                </Badge>
              ))
            ) : (
              <span className="italic text-zinc-500">None specified</span>
            )}
          </dd>
        </div>
      </dl>
    </div>
  );
}

function SceneCard({
  scene,
  isExpanded,
  onToggle,
}: {
  scene: SceneBreakdown;
  isExpanded: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#16161F]/60">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isExpanded}
        className="flex w-full items-start justify-between gap-4 px-4 py-3.5 text-left transition-colors hover:bg-white/[0.03]"
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="violet">Scene {scene.scene_number}</Badge>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-zinc-200">
              <MapPin className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
              {scene.location}
            </span>
            <span className="inline-flex items-center gap-1 text-xs text-zinc-400">
              <Clock className="h-3.5 w-3.5 text-zinc-500" aria-hidden="true" />
              {scene.time}
            </span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-zinc-300">
            {scene.summary}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2 pt-0.5">
          <Badge variant="muted">
            {scene.shots.length} {scene.shots.length === 1 ? "shot" : "shots"}
          </Badge>
          {isExpanded ? (
            <ChevronUp className="h-4 w-4 text-zinc-400" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 text-zinc-400" aria-hidden="true" />
          )}
        </div>
      </button>

      {isExpanded && (
        <div className="space-y-3 border-t border-white/[0.06] bg-[#09090D]/50 p-4">
          {scene.shots.map((shot) => (
            <div
              key={shot.shot_number}
              className="rounded-lg border border-white/[0.07] bg-[#111117] p-3.5"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md border border-[#8B5CF6]/30 bg-[#8B5CF6]/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-violet-300">
                  SHOT {scene.scene_number}.{shot.shot_number}
                </span>
                <Badge variant="default">
                  <Camera className="h-3 w-3 text-[#A78BFA]" aria-hidden="true" />
                  {shot.shot_type}
                </Badge>
                <Badge variant="muted">
                  <Video className="h-3 w-3 text-zinc-400" aria-hidden="true" />
                  {shot.camera_angle}
                </Badge>
                <Badge variant="muted">
                  <Move className="h-3 w-3 text-zinc-400" aria-hidden="true" />
                  {shot.camera_movement}
                </Badge>
              </div>

              <p className="mt-2.5 text-xs leading-relaxed text-zinc-200">
                {shot.action}
              </p>

              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div className="rounded-lg border border-white/[0.06] bg-[#09090D]/80 p-2.5">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                    Start Frame
                  </span>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-300">
                    {shot.start_frame}
                  </p>
                </div>
                <div className="rounded-lg border border-white/[0.06] bg-[#09090D]/80 p-2.5">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                    End Frame
                  </span>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-300">
                    {shot.end_frame}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function EmptyBlueprintState() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 py-14 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#8B5CF6]/30 bg-[#8B5CF6]/10 text-[#A78BFA]">
        <Clapperboard className="h-6 w-6" aria-hidden="true" />
      </div>
      <h3 className="mt-4 text-base font-semibold text-white">
        Production blueprint awaits your script
      </h3>
      <p className="mt-2 max-w-md text-xs leading-relaxed text-zinc-400">
        Paste a screenplay on the left—or load the sample script—and select{" "}
        <span className="font-medium text-zinc-200">Analyze with AI</span> to
        generate a structured pre-production breakdown.
      </p>

      <div className="mt-8 grid w-full max-w-lg grid-cols-1 gap-3 text-left sm:grid-cols-2">
        <div className="rounded-xl border border-white/[0.06] bg-[#16161F]/60 p-3.5">
          <div className="flex items-center gap-2 text-xs font-medium text-zinc-200">
            <Sparkles className="h-3.5 w-3.5 text-[#8B5CF6]" aria-hidden="true" />
            Story & Logline
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">
            Extracts film title, single-sentence logline, and verified locations.
          </p>
        </div>
        <div className="rounded-xl border border-white/[0.06] bg-[#16161F]/60 p-3.5">
          <div className="flex items-center gap-2 text-xs font-medium text-zinc-200">
            <Users className="h-3.5 w-3.5 text-[#8B5CF6]" aria-hidden="true" />
            Character Profiles
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">
            Captures hair, wardrobe, and props grounded directly in the text.
          </p>
        </div>
        <div className="rounded-xl border border-white/[0.06] bg-[#16161F]/60 p-3.5 sm:col-span-2">
          <div className="flex items-center gap-2 text-xs font-medium text-zinc-200">
            <Film className="h-3.5 w-3.5 text-[#8B5CF6]" aria-hidden="true" />
            Scene-by-Scene Shot Lists
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">
            Breaks scenes into chronological shots with shot type, camera angle,
            movement, action, and opening/closing frame compositions.
          </p>
        </div>
      </div>
    </div>
  );
}

function LoadingBlueprintState() {
  return (
    <div className="space-y-5 p-5" aria-busy="true" aria-live="polite">
      <div className="space-y-2.5 rounded-xl border border-white/[0.06] bg-[#16161F]/50 p-4">
        <div className="h-4 w-32 animate-pulse rounded bg-white/10" />
        <div className="h-6 w-2/3 animate-pulse rounded bg-white/10" />
        <div className="h-4 w-full animate-pulse rounded bg-white/[0.06]" />
      </div>
      <div className="grid grid-cols-3 gap-3">
        {[1, 2, 3].map((item) => (
          <div
            key={item}
            className="h-20 animate-pulse rounded-xl border border-white/[0.06] bg-[#16161F]/50"
          />
        ))}
      </div>
      <div className="space-y-3">
        <div className="h-28 animate-pulse rounded-xl border border-white/[0.06] bg-[#16161F]/50" />
        <div className="h-36 animate-pulse rounded-xl border border-white/[0.06] bg-[#16161F]/50" />
      </div>
    </div>
  );
}

export function ProductionIntelligence({
  analysis,
  stats,
  model,
  canonicalCharacters = [],
  isLoading,
}: ProductionIntelligenceProps) {
  const [collapsedScenes, setCollapsedScenes] = useState<Set<number>>(
    () => new Set()
  );

  const toggleScene = (sceneNumber: number) => {
    setCollapsedScenes((prev) => {
      const next = new Set(prev);
      if (next.has(sceneNumber)) {
        next.delete(sceneNumber);
      } else {
        next.add(sceneNumber);
      }
      return next;
    });
  };

  const allCollapsed =
    analysis !== null &&
    analysis.scenes.length > 0 &&
    analysis.scenes.every((scene) => collapsedScenes.has(scene.scene_number));

  const toggleAllScenes = () => {
    if (!analysis) return;
    if (allCollapsed) {
      setCollapsedScenes(new Set());
    } else {
      setCollapsedScenes(
        new Set(analysis.scenes.map((scene) => scene.scene_number))
      );
    }
  };

  return (
    <Card className="flex flex-col overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] px-5 py-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#16161F] text-[#A78BFA]">
            <Layers className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white">
              Production Intelligence
            </h2>
            <p className="text-xs text-zinc-400">
              Structured characters, locations, scenes, and shot breakdown
            </p>
          </div>
        </div>

        {model && analysis && !isLoading && (
          <Badge variant="muted" className="font-mono text-[11px]">
            {model}
          </Badge>
        )}
      </div>

      {isLoading ? (
        <LoadingBlueprintState />
      ) : !analysis || !stats ? (
        <EmptyBlueprintState />
      ) : (
        <div className="space-y-6 p-5">
          {/* Title & Logline */}
          <div className="rounded-xl border border-[#8B5CF6]/25 bg-[#16161F]/80 p-4">
            <Badge variant="violet">Blueprint Summary</Badge>
            <h3 className="mt-2.5 text-xl font-semibold tracking-tight text-white">
              {analysis.title}
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-zinc-300">
              {analysis.logline}
            </p>
          </div>

          {/* Summary Counts */}
          <div className="grid grid-cols-3 gap-3">
            <StatTile
              label="Characters"
              value={stats.characterCount}
              icon={Users}
            />
            <StatTile label="Scenes" value={stats.sceneCount} icon={Film} />
            <StatTile label="Shots" value={stats.shotCount} icon={Camera} />
          </div>

          {/* Locations */}
          <section aria-labelledby="locations-heading">
            <div className="flex items-center justify-between">
              <h3
                id="locations-heading"
                className="text-xs font-semibold uppercase tracking-wider text-zinc-400"
              >
                Locations ({analysis.locations.length})
              </h3>
            </div>
            {analysis.locations.length > 0 ? (
              <div className="mt-2.5 flex flex-wrap gap-2">
                {analysis.locations.map((location, index) => (
                  <Badge key={`${location}-${index}`} variant="default">
                    <MapPin
                      className="h-3 w-3 text-[#A78BFA]"
                      aria-hidden="true"
                    />
                    {location}
                  </Badge>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-xs italic text-zinc-500">
                No explicit locations identified.
              </p>
            )}
          </section>

          {/* Character List */}
          <section aria-labelledby="characters-heading">
            <div className="flex items-center justify-between gap-3">
              <h3
                id="characters-heading"
                className="text-xs font-semibold uppercase tracking-wider text-zinc-400"
              >
                Characters ({analysis.characters.length})
              </h3>
              {canonicalCharacters.length > 0 && (
                <Link
                  href="/characters"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#A78BFA] transition-colors hover:text-violet-200"
                >
                  <span>Open Character Intelligence</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              )}
            </div>
            {analysis.characters.length > 0 ? (
              <div className="mt-3 grid grid-cols-1 gap-3 xl:grid-cols-2">
                {analysis.characters.map((character, index) => {
                  const canonical = canonicalCharacters.find(
                    (c) =>
                      c.name.trim().toLowerCase() ===
                      character.name.trim().toLowerCase()
                  );
                  return (
                    <CharacterCard
                      key={`${character.name}-${index}`}
                      character={character}
                      canonicalId={canonical?.id}
                    />
                  );
                })}
              </div>
            ) : (
              <p className="mt-2 text-xs italic text-zinc-500">
                No characters identified in the submitted screenplay.
              </p>
            )}
          </section>

          {/* Scene & Shot Breakdown */}
          <section aria-labelledby="scenes-heading">
            <div className="flex items-center justify-between gap-3">
              <h3
                id="scenes-heading"
                className="text-xs font-semibold uppercase tracking-wider text-zinc-400"
              >
                Scene & Shot Breakdown ({analysis.scenes.length})
              </h3>
              {analysis.scenes.length > 1 && (
                <button
                  type="button"
                  onClick={toggleAllScenes}
                  className="text-xs font-medium text-[#A78BFA] transition-colors hover:text-violet-200"
                >
                  {allCollapsed ? "Expand all" : "Collapse all"}
                </button>
              )}
            </div>

            <div className="mt-3 space-y-3">
              {analysis.scenes.map((scene) => (
                <SceneCard
                  key={scene.scene_number}
                  scene={scene}
                  isExpanded={!collapsedScenes.has(scene.scene_number)}
                  onToggle={() => toggleScene(scene.scene_number)}
                />
              ))}
            </div>
          </section>
        </div>
      )}
    </Card>
  );
}
