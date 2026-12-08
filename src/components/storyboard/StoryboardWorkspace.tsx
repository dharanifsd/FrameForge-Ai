"use client";

import Link from "next/link";
import { useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clapperboard,
  Clock,
  Film,
  Layers,
  Loader2,
  MapPin,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  User,
  Users,
} from "lucide-react";
import { useProject } from "@/components/providers/ProjectProvider";
import { StoryboardShotCard } from "@/components/storyboard/StoryboardShotCard";
import { VisualStyleEnvironmentPanel } from "@/components/storyboard/VisualStyleEnvironmentPanel";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import {
  countTotalStoryboardShots,
  findEnvironmentForScene,
  formatSceneHeading,
  getSceneCharacters,
  makeSceneId,
} from "@/lib/storyboard";
import type {
  AnalyzeErrorResponse,
  GenerateStoryboardSuccessResponse,
  RegenerateShotSuccessResponse,
  StoryboardScene,
  StoryboardShot,
} from "@/types/film";

export function StoryboardWorkspace() {
  const {
    project,
    isHydrating,
    updateVisualStyleInProject,
    updateEnvironmentInProject,
    upsertStoryboardInProject,
  } = useProject();

  const scenes = project.analysis?.scenes ?? [];
  const [selectedSceneNumber, setSelectedSceneNumber] = useState<number | null>(
    null
  );
  const [showSettings, setShowSettings] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [regeneratingShotId, setRegeneratingShotId] = useState<string | null>(
    null
  );
  const [confirmOverwritePrompt, setConfirmOverwritePrompt] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const activeScene =
    scenes.find((s) => s.scene_number === selectedSceneNumber) ??
    scenes[0] ??
    null;

  const activeSceneId = activeScene ? makeSceneId(activeScene.scene_number) : "";
  const activeStoryboard = activeSceneId
    ? project.storyboards[activeSceneId] ?? null
    : null;
  const activeEnvironment = activeScene
    ? findEnvironmentForScene(activeScene, project.environments)
    : null;
  const activeCharacters = activeScene
    ? getSceneCharacters(activeScene, project.characters)
    : [];

  const totalScenes = scenes.length;
  const generatedScenesCount = scenes.filter((s) => {
    const sb = project.storyboards[makeSceneId(s.scene_number)];
    return Boolean(sb && sb.shots.length > 0);
  }).length;
  const totalStoryboardShots = countTotalStoryboardShots(project);

  const handleGenerateStoryboard = async (confirmOverwrite = false) => {
    if (!activeScene) return;

    if (activeStoryboard && activeStoryboard.shots.length > 0 && !confirmOverwrite) {
      setConfirmOverwritePrompt(true);
      return;
    }

    setConfirmOverwritePrompt(false);
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsGenerating(true);

    try {
      const response = await fetch("/api/storyboard/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sceneId: activeSceneId,
          projectId: project.id,
          confirmOverwrite,
        }),
      });

      const payload = (await response.json()) as
        | GenerateStoryboardSuccessResponse
        | AnalyzeErrorResponse;

      if (!response.ok) {
        const err = payload as AnalyzeErrorResponse;
        if (err.code === "CONFIRM_OVERWRITE") {
          setConfirmOverwritePrompt(true);
          return;
        }
        setErrorMsg(err.details ? `${err.error} (${err.details})` : err.error);
        return;
      }

      const success = payload as GenerateStoryboardSuccessResponse;
      upsertStoryboardInProject(success.storyboard);
      setSuccessMsg(
        `Generated ${success.storyboard.shots.length} cinematic shots for Scene ${activeScene.scene_number} using ${success.model}.`
      );
    } catch {
      setErrorMsg("Unable to reach storyboard generation endpoint.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSaveShot = async (updatedShot: StoryboardShot): Promise<boolean> => {
    if (!activeSceneId) return false;
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const response = await fetch(
        `/api/storyboard/${encodeURIComponent(activeSceneId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ shot: updatedShot }),
        }
      );

      const payload = (await response.json()) as
        | { storyboard: StoryboardScene }
        | AnalyzeErrorResponse;

      if (!response.ok) {
        setErrorMsg(
          (payload as AnalyzeErrorResponse).error || "Failed to save shot edits."
        );
        return false;
      }

      upsertStoryboardInProject(
        (payload as { storyboard: StoryboardScene }).storyboard
      );
      setSuccessMsg(`Saved edits for Shot ${updatedShot.shotNumber}.`);
      return true;
    } catch {
      setErrorMsg("Network error while saving shot edits.");
      return false;
    }
  };

  const handleRegenerateShot = async (
    shotId: string,
    confirmOverwrite = false
  ) => {
    if (!activeSceneId) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setRegeneratingShotId(shotId);

    try {
      const response = await fetch("/api/storyboard/regenerate-shot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sceneId: activeSceneId,
          shotId,
          projectId: project.id,
          confirmOverwrite,
        }),
      });

      const payload = (await response.json()) as
        | RegenerateShotSuccessResponse
        | AnalyzeErrorResponse;

      if (!response.ok) {
        const err = payload as AnalyzeErrorResponse;
        setErrorMsg(err.details ? `${err.error} (${err.details})` : err.error);
        return;
      }

      const success = payload as RegenerateShotSuccessResponse;
      upsertStoryboardInProject(success.storyboard);
      setSuccessMsg(
        `Regenerated Shot ${success.shot.shotNumber} with ${success.model}.`
      );
    } catch {
      setErrorMsg("Unable to reach shot regeneration endpoint.");
    } finally {
      setRegeneratingShotId(null);
    }
  };

  if (isHydrating) {
    return (
      <div className="space-y-6 py-8">
        <div className="h-24 animate-pulse rounded-2xl border border-white/[0.06] bg-[#111117]" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="h-96 animate-pulse rounded-2xl border border-white/[0.06] bg-[#111117] lg:col-span-4" />
          <div className="h-96 animate-pulse rounded-2xl border border-white/[0.06] bg-[#111117] lg:col-span-8" />
        </div>
      </div>
    );
  }

  if (!project.analysis || scenes.length === 0) {
    return (
      <div className="py-10">
        <Card className="px-6 py-16 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#8B5CF6]/30 bg-[#8B5CF6]/10 text-[#A78BFA]">
            <Clapperboard className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-lg font-semibold text-white">
            Analyze a screenplay to unlock the Storyboard Engine
          </h1>
          <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-zinc-400">
            Once your screenplay is analyzed, every scene becomes available here
            for character-aware, environment-grounded cinematic shot planning.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#8B5CF6] px-5 py-2.5 text-sm font-medium text-white shadow-sm shadow-[#8B5CF6]/25 hover:bg-[#7C3AED]"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>Open Screenplay Engine</span>
          </Link>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 py-8">
      {/* A. PROJECT HEADER */}
      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="violet">Cinematic Storyboard Engine</Badge>
              <Badge variant="muted" className="font-mono text-[11px]">
                {project.id}
              </Badge>
            </div>
            <h1 className="mt-2.5 text-2xl font-semibold tracking-tight text-white">
              {project.analysis.title}
            </h1>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-zinc-400">
              {project.analysis.logline}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-4 rounded-xl border border-white/[0.08] bg-[#09090D] px-4 py-2.5 text-xs">
              <div>
                <span className="block text-[10px] uppercase tracking-wider text-zinc-500">
                  Scenes
                </span>
                <span className="font-mono text-sm font-semibold text-white">
                  {totalScenes}
                </span>
              </div>
              <div className="h-7 w-px bg-white/10" />
              <div>
                <span className="block text-[10px] uppercase tracking-wider text-zinc-500">
                  Storyboard Shots
                </span>
                <span className="font-mono text-sm font-semibold text-white">
                  {totalStoryboardShots}
                </span>
              </div>
              <div className="h-7 w-px bg-white/10" />
              <div>
                <span className="block text-[10px] uppercase tracking-wider text-zinc-500">
                  Status
                </span>
                <span className="font-medium text-violet-300">
                  {generatedScenesCount}/{totalScenes} scenes ready
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowSettings((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-medium transition-colors ${
                showSettings
                  ? "border-[#8B5CF6]/50 bg-[#8B5CF6]/15 text-violet-200"
                  : "border-white/10 bg-[#16161F] text-zinc-200 hover:border-[#8B5CF6]/40"
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Style & Environment</span>
            </button>
          </div>
        </div>
      </Card>

      {showSettings && (
        <VisualStyleEnvironmentPanel
          key={activeEnvironment?.id ?? "no-env"}
          visualStyle={project.visualStyle}
          environment={activeEnvironment}
          onStyleSaved={updateVisualStyleInProject}
          onEnvironmentSaved={updateEnvironmentInProject}
        />
      )}

      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <p>{errorMsg}</p>
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-200"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          <p>{successMsg}</p>
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* B. SCENE SELECTOR */}
        <aside className="space-y-3 lg:col-span-4">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Scenes ({scenes.length})
            </h2>
            <span className="text-[11px] text-zinc-500">
              Select a scene to storyboard
            </span>
          </div>

          <div className="space-y-2.5">
            {scenes.map((scene) => {
              const sId = makeSceneId(scene.scene_number);
              const isSelected = activeScene?.scene_number === scene.scene_number;
              const sb = project.storyboards[sId];
              const sceneChars = getSceneCharacters(scene, project.characters);
              const heading = formatSceneHeading(scene);

              return (
                <button
                  key={sId}
                  type="button"
                  onClick={() => {
                    setSelectedSceneNumber(scene.scene_number);
                    setConfirmOverwritePrompt(false);
                    setErrorMsg(null);
                  }}
                  className={`w-full rounded-2xl border p-4 text-left transition-all ${
                    isSelected
                      ? "border-[#8B5CF6]/55 bg-[#16161F] shadow-md shadow-[#8B5CF6]/10"
                      : "border-white/[0.08] bg-[#111117] hover:border-white/15"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant={isSelected ? "violet" : "muted"}>
                      Scene {scene.scene_number}
                    </Badge>
                    {sb ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                        {sb.shots.length} shots
                      </span>
                    ) : (
                      <span className="text-[11px] text-zinc-500">
                        Not generated
                      </span>
                    )}
                  </div>

                  <h3 className="mt-2.5 text-xs font-semibold tracking-wide text-white">
                    {heading}
                  </h3>

                  <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px] text-zinc-400">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3 text-zinc-500" />
                      {scene.location}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3 text-zinc-500" />
                      {scene.time}
                    </span>
                  </div>

                  <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-zinc-400">
                    {scene.summary}
                  </p>

                  <div className="mt-3 flex items-center gap-3 border-t border-white/[0.06] pt-2.5 text-[11px] text-zinc-500">
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3 w-3" />
                      {sceneChars.length}{" "}
                      {sceneChars.length === 1 ? "character" : "characters"}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Film className="h-3 w-3" />
                      {sb ? `${sb.shots.length} storyboard shots` : "0 shots"}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* C. STORYBOARD WORKSPACE */}
        <div className="space-y-5 lg:col-span-8">
          {activeScene && (
            <>
              <Card className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="violet">
                        Scene {activeScene.scene_number}
                      </Badge>
                      {activeStoryboard && (
                        <Badge variant="muted" className="capitalize">
                          {activeStoryboard.status}
                        </Badge>
                      )}
                      {activeStoryboard?.model && (
                        <Badge variant="muted" className="font-mono text-[11px]">
                          {activeStoryboard.model}
                        </Badge>
                      )}
                    </div>
                    <h2 className="mt-2.5 text-lg font-semibold text-white">
                      {activeStoryboard?.sceneTitle ??
                        formatSceneHeading(activeScene)}
                    </h2>
                    <p className="mt-1.5 text-xs leading-relaxed text-zinc-300">
                      {activeStoryboard?.sceneOverview ?? activeScene.summary}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleGenerateStoryboard(false)}
                    disabled={isGenerating}
                    className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#8B5CF6] px-4 py-2.5 text-xs font-medium text-white shadow-sm shadow-[#8B5CF6]/25 transition-colors hover:bg-[#7C3AED] disabled:opacity-50"
                  >
                    {isGenerating ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Planning Shots...</span>
                      </>
                    ) : activeStoryboard ? (
                      <>
                        <RefreshCw className="h-4 w-4" />
                        <span>Regenerate Scene</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4" />
                        <span>Generate Storyboard</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Explicit Overwrite Confirmation Banner */}
                {confirmOverwritePrompt && activeStoryboard && (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5 text-xs text-amber-200">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                      <div>
                        <p className="font-medium text-amber-100">
                          Replace existing storyboard for Scene{" "}
                          {activeScene.scene_number}?
                        </p>
                        <p className="mt-0.5 text-[11px] text-amber-200/80">
                          {activeStoryboard.shots.some((s) => s.userEdited)
                            ? "Warning: This scene contains manually edited shots that will be replaced."
                            : "Generating again will replace the current shot sequence for this scene."}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmOverwritePrompt(false)}
                        className="rounded-lg border border-white/15 bg-[#111117] px-3 py-1.5 text-xs text-zinc-200"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleGenerateStoryboard(true)}
                        className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-500"
                      >
                        Confirm Regenerate
                      </button>
                    </div>
                  </div>
                )}

                {/* Character Reference Indicators & Environment Strip */}
                <div className="mt-4 grid grid-cols-1 gap-3 border-t border-white/[0.06] pt-4 text-xs sm:grid-cols-2">
                  <div className="rounded-xl border border-white/[0.06] bg-[#09090D]/70 p-3">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                      Characters in Scene ({activeCharacters.length})
                    </span>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {activeCharacters.length > 0 ? (
                        activeCharacters.map((char) => (
                          <Link
                            key={char.id}
                            href={`/characters/${char.id}`}
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                              char.status === "confirmed"
                                ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20"
                                : "border-amber-500/35 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20"
                            }`}
                          >
                            <User className="h-3 w-3" />
                            <span>{char.name}</span>
                            <span className="text-[10px] opacity-80">
                              ({char.status})
                            </span>
                          </Link>
                        ))
                      ) : (
                        <span className="italic text-zinc-500">
                          No matching character profiles
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="rounded-xl border border-white/[0.06] bg-[#09090D]/70 p-3">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                      Environment Context
                    </span>
                    {activeEnvironment && (
                      <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-300">
                        <span className="font-medium text-white">
                          {activeEnvironment.locationName}
                        </span>{" "}
                        ({activeEnvironment.interiorOrExterior} ·{" "}
                        {activeEnvironment.timeOfDay}) —{" "}
                        {activeEnvironment.lighting}
                        {activeEnvironment.referenceImageUrl
                          ? " · Reference image attached"
                          : ""}
                      </p>
                    )}
                  </div>
                </div>
              </Card>

              {/* Shot Cards or Loading / Empty State */}
              {isGenerating ? (
                <div className="space-y-4">
                  {[1, 2, 3].map((item) => (
                    <div
                      key={item}
                      className="h-56 animate-pulse rounded-2xl border border-white/[0.06] bg-[#111117]"
                    />
                  ))}
                </div>
              ) : !activeStoryboard ? (
                <Card className="px-6 py-14 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#8B5CF6]/30 bg-[#8B5CF6]/10 text-[#A78BFA]">
                    <Layers className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-white">
                    No storyboard shots generated for Scene{" "}
                    {activeScene.scene_number} yet
                  </h3>
                  <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-zinc-400">
                    Click{" "}
                    <span className="font-medium text-zinc-200">
                      Generate Storyboard
                    </span>{" "}
                    to have Gemini plan cinematic coverage, start/end frame
                    compositions, and production-ready image & video prompts
                    using your confirmed character profiles.
                  </p>
                </Card>
              ) : (
                <div className="space-y-4">
                  {activeStoryboard.shots.map((shot) => (
                    <StoryboardShotCard
                      key={shot.id}
                      shot={shot}
                      projectCharacters={project.characters}
                      onSaveShot={handleSaveShot}
                      onRegenerateShot={handleRegenerateShot}
                      isRegenerating={regeneratingShotId === shot.id}
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
