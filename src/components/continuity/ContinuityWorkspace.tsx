"use client";

import Link from "next/link";
import { useRef, useState, type ChangeEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  History,
  ImagePlus,
  Loader2,
  Maximize2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { ContinuityReportView } from "@/components/continuity/ContinuityReportView";
import { useProject } from "@/components/providers/ProjectProvider";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { ImageLightbox } from "@/components/ui/ImageLightbox";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_IMAGE_SIZE_BYTES,
  type AllowedImageMimeType,
} from "@/lib/schemas";
import {
  findEnvironmentForScene,
  formatSceneHeading,
  getSceneCharacters,
  makeSceneId,
} from "@/lib/storyboard";
import type {
  AnalyzeContinuitySuccessResponse,
  AnalyzeErrorResponse,
  CharacterProfile,
  ContinuityReportRecord,
  EnvironmentProfile,
  UploadImageSuccessResponse,
} from "@/types/film";

export function ContinuityWorkspace() {
  const {
    project,
    isHydrating,
    updateCharacterInProject,
    updateEnvironmentInProject,
    prependContinuityReportInProject,
  } = useProject();

  const scenes = project.analysis?.scenes ?? [];
  const reports = project.continuityReports ?? [];

  const [selectedSceneNumber, setSelectedSceneNumber] = useState<number | null>(
    null
  );
  const [selectedShotId, setSelectedShotId] = useState<string>("");
  const [selectedCharacterId, setSelectedCharacterId] = useState<string>("");
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);

  // Uploaded generated frame state (separate from canonical references)
  const [generatedFrameId, setGeneratedFrameId] = useState<string | null>(null);
  const [generatedFrameUrl, setGeneratedFrameUrl] = useState<string | null>(
    null
  );

  const [uploadingTarget, setUploadingTarget] = useState<
    "generated" | "character" | "environment" | null
  >(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<{
    src: string;
    alt: string;
    title: string;
    subtitle?: string;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const generatedInputRef = useRef<HTMLInputElement | null>(null);
  const characterInputRef = useRef<HTMLInputElement | null>(null);
  const environmentInputRef = useRef<HTMLInputElement | null>(null);

  const activeScene =
    scenes.find((s) => s.scene_number === selectedSceneNumber) ??
    scenes[0] ??
    null;
  const activeSceneId = activeScene ? makeSceneId(activeScene.scene_number) : "";
  const activeStoryboard = activeSceneId
    ? project.storyboards[activeSceneId] ?? null
    : null;
  const shots = activeStoryboard?.shots ?? [];

  const activeShot =
    shots.find((s) => s.id === selectedShotId) ?? shots[0] ?? null;

  const sceneCharacters = activeScene
    ? getSceneCharacters(activeScene, project.characters)
    : project.characters;
  const selectableCharacters =
    project.characters.length > 0 ? project.characters : sceneCharacters;

  const activeCharacter =
    selectableCharacters.find((c) => c.id === selectedCharacterId) ??
    sceneCharacters[0] ??
    selectableCharacters[0] ??
    null;

  const activeEnvironment = activeScene
    ? findEnvironmentForScene(activeScene, project.environments)
    : null;

  const activeReport: ContinuityReportRecord | null =
    reports.find((r) => r.id === selectedReportId) ?? reports[0] ?? null;

  const uploadImage = async (
    file: File,
    target: "generated" | "character" | "environment"
  ) => {
    setErrorMsg(null);
    setSuccessMsg(null);

    if (
      !ALLOWED_IMAGE_MIME_TYPES.includes(file.type as AllowedImageMimeType)
    ) {
      setErrorMsg(
        "Unsupported image type. Upload a JPEG, PNG, or WebP file (max 8 MB)."
      );
      return;
    }
    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      setErrorMsg(
        `File (${(file.size / (1024 * 1024)).toFixed(1)} MB) exceeds the 8 MB limit.`
      );
      return;
    }

    setUploadingTarget(target);
    try {
      const formData = new FormData();
      formData.append("file", file);
      if (target === "character" && activeCharacter) {
        formData.append("characterId", activeCharacter.id);
      } else if (target === "environment" && activeEnvironment) {
        formData.append("environmentId", activeEnvironment.id);
      }

      const res = await fetch("/api/uploads", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as
        | UploadImageSuccessResponse
        | AnalyzeErrorResponse;

      if (!res.ok) {
        setErrorMsg((data as AnalyzeErrorResponse).error || "Upload failed.");
        return;
      }

      const uploaded = data as UploadImageSuccessResponse;
      if (target === "generated") {
        if (
          generatedFrameId &&
          !reports.some((r) => r.generatedFrameImageId === generatedFrameId)
        ) {
          void fetch(`/api/uploads/${encodeURIComponent(generatedFrameId)}`, {
            method: "DELETE",
          }).catch(() => {});
        }
        setGeneratedFrameId(uploaded.imageId);
        setGeneratedFrameUrl(uploaded.imageUrl);
        setSuccessMsg("Generated frame uploaded and ready for continuity audit.");
      } else if (target === "character" && activeCharacter) {
        const updatedChar: CharacterProfile = {
          ...activeCharacter,
          referenceImageId: uploaded.imageId,
          referenceImageUrl: uploaded.imageUrl,
          updatedAt: new Date().toISOString(),
        };
        updateCharacterInProject(updatedChar);
        setSuccessMsg(
          `Updated canonical reference image for ${activeCharacter.name}.`
        );
      } else if (target === "environment" && activeEnvironment) {
        const updatedEnv: EnvironmentProfile = {
          ...activeEnvironment,
          referenceImageId: uploaded.imageId,
          referenceImageUrl: uploaded.imageUrl,
          updatedAt: new Date().toISOString(),
        };
        updateEnvironmentInProject(updatedEnv);
        setSuccessMsg(
          `Updated environment reference image for ${activeEnvironment.locationName}.`
        );
      }
    } catch {
      setErrorMsg("Network error while uploading image.");
    } finally {
      setUploadingTarget(null);
    }
  };

  const handleFileInput =
    (target: "generated" | "character" | "environment") =>
    (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (file) void uploadImage(file, target);
    };

  const handleRemoveGeneratedFrame = async () => {
    if (!generatedFrameId) return;
    const idToDelete = generatedFrameId;
    setGeneratedFrameId(null);
    setGeneratedFrameUrl(null);
    await fetch(`/api/uploads/${encodeURIComponent(idToDelete)}`, {
      method: "DELETE",
    }).catch(() => {});
  };

  const handleRemoveEnvironmentRef = async () => {
    if (!activeEnvironment || !activeEnvironment.referenceImageId) return;
    try {
      const res = await fetch(
        `/api/environments/${encodeURIComponent(activeEnvironment.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            referenceImageId: null,
            referenceImageUrl: null,
          }),
        }
      );
      if (res.ok) {
        const data = (await res.json()) as { environment: EnvironmentProfile };
        updateEnvironmentInProject(data.environment);
      }
    } catch {
      setErrorMsg("Failed to remove environment reference image.");
    }
  };

  const handleAnalyzeContinuity = async () => {
    if (!activeScene || !activeCharacter) {
      setErrorMsg("Select a valid scene and character first.");
      return;
    }
    if (!generatedFrameId) {
      setErrorMsg(
        "Upload a generated cinematic frame (JPEG, PNG, or WebP) to audit."
      );
      return;
    }

    setErrorMsg(null);
    setSuccessMsg(null);
    setIsAnalyzing(true);

    try {
      const response = await fetch("/api/continuity/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: project.id,
          characterId: activeCharacter.id,
          sceneId: activeSceneId,
          shotId: activeShot?.id ?? `scene-${activeScene.scene_number}-shot-1`,
          generatedFrameImageId: generatedFrameId,
          environmentImageId: activeEnvironment?.referenceImageId,
        }),
      });

      const payload = (await response.json()) as
        | AnalyzeContinuitySuccessResponse
        | AnalyzeErrorResponse;

      if (!response.ok) {
        const err = payload as AnalyzeErrorResponse;
        setErrorMsg(err.details ? `${err.error} (${err.details})` : err.error);
        return;
      }

      const success = payload as AnalyzeContinuitySuccessResponse;
      prependContinuityReportInProject(success.report);
      setSelectedReportId(success.report.id);
      setSuccessMsg(
        `Continuity audit completed with ${success.model} (${success.report.analysis.overall_status.toUpperCase()}).`
      );
    } catch {
      setErrorMsg("Unable to reach Continuity Guardian analysis endpoint.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  if (isHydrating) {
    return (
      <div className="space-y-6 py-8">
        <div className="h-24 animate-pulse rounded-2xl border border-white/[0.06] bg-[#111117]" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="h-96 animate-pulse rounded-2xl border border-white/[0.06] bg-[#111117] lg:col-span-5" />
          <div className="h-96 animate-pulse rounded-2xl border border-white/[0.06] bg-[#111117] lg:col-span-7" />
        </div>
      </div>
    );
  }

  if (!project.analysis || scenes.length === 0 || project.characters.length === 0) {
    return (
      <div className="py-10">
        <Card className="px-6 py-16 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#8B5CF6]/30 bg-[#8B5CF6]/10 text-[#A78BFA]">
            <ShieldCheck className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-lg font-semibold text-white">
            Analyze a screenplay to launch Continuity Guardian
          </h1>
          <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-zinc-400">
            Continuity Guardian audits generated film frames against your
            canonical character profiles, environment settings, and storyboard
            shots.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#8B5CF6] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#7C3AED]"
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
      {/* A. PAGE HEADER */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.06] pb-6">
        <div>
          <Badge variant="violet">Visual Quality Control</Badge>
          <h1 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            Continuity Guardian
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-zinc-400">
            Detect visual inconsistencies in AI-generated film frames before
            they enter production.
          </p>
        </div>

        <Badge variant="muted" className="font-mono text-xs">
          {reports.length}{" "}
          {reports.length === 1 ? "saved report" : "saved reports"}
        </Badge>
      </div>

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

      {/* B. TWO-COLUMN ANALYSIS WORKSPACE */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* LEFT COLUMN — REFERENCE INPUT */}
        <div className="space-y-5 lg:col-span-5">
          <Card className="space-y-4 p-5 text-xs">
            <h2 className="text-sm font-semibold text-white">
              Production Context & References
            </h2>

            {/* Project Selector */}
            <div>
              <label className="text-[11px] font-medium text-zinc-400">
                Project
              </label>
              <select
                value={project.id}
                disabled
                aria-label="Project selector"
                className="mt-1 w-full rounded-xl border border-white/10 bg-[#09090D] px-3 py-2 text-xs text-zinc-200"
              >
                <option value={project.id}>
                  {project.analysis.title} ({project.id})
                </option>
              </select>
            </div>

            {/* Scene Selector */}
            <div>
              <label
                htmlFor="cg-scene-select"
                className="text-[11px] font-medium text-zinc-400"
              >
                Scene
              </label>
              <select
                id="cg-scene-select"
                value={activeScene?.scene_number ?? ""}
                onChange={(e) => {
                  setSelectedSceneNumber(Number(e.target.value));
                  setSelectedShotId("");
                }}
                className="mt-1 w-full rounded-xl border border-white/10 bg-[#09090D] px-3 py-2 text-xs text-white focus:border-[#8B5CF6] focus:outline-none"
              >
                {scenes.map((scene) => (
                  <option key={scene.scene_number} value={scene.scene_number}>
                    Scene {scene.scene_number}: {formatSceneHeading(scene)}
                  </option>
                ))}
              </select>
            </div>

            {/* Shot Selector */}
            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="cg-shot-select"
                  className="text-[11px] font-medium text-zinc-400"
                >
                  Storyboard Shot
                </label>
                {!activeStoryboard && (
                  <Link
                    href="/storyboard"
                    className="text-[11px] font-medium text-[#A78BFA] hover:text-violet-200"
                  >
                    Generate storyboard →
                  </Link>
                )}
              </div>
              <select
                id="cg-shot-select"
                value={activeShot?.id ?? ""}
                onChange={(e) => setSelectedShotId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/10 bg-[#09090D] px-3 py-2 text-xs text-white focus:border-[#8B5CF6] focus:outline-none"
              >
                {shots.length > 0 ? (
                  shots.map((shot) => (
                    <option key={shot.id} value={shot.id}>
                      Shot {shot.shotNumber}: {shot.shotType} —{" "}
                      {shot.shotPurpose}
                    </option>
                  ))
                ) : (
                  <option value="">
                    Scene {activeScene?.scene_number} Overview (no storyboard
                    shots yet)
                  </option>
                )}
              </select>
            </div>

            {/* Character Selector */}
            <div>
              <label
                htmlFor="cg-character-select"
                className="text-[11px] font-medium text-zinc-400"
              >
                Target Character
              </label>
              <select
                id="cg-character-select"
                value={activeCharacter?.id ?? ""}
                onChange={(e) => setSelectedCharacterId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/10 bg-[#09090D] px-3 py-2 text-xs text-white focus:border-[#8B5CF6] focus:outline-none"
              >
                {selectableCharacters.map((char) => (
                  <option key={char.id} value={char.id}>
                    {char.name} ({char.status})
                  </option>
                ))}
              </select>
            </div>

            {/* Canonical Character Reference Preview */}
            <div className="rounded-xl border border-white/[0.07] bg-[#09090D]/80 p-3.5">
              <input
                ref={characterInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileInput("character")}
                className="hidden"
              />
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-zinc-200">
                  Canonical Character Reference
                </span>
                <button
                  type="button"
                  onClick={() => characterInputRef.current?.click()}
                  disabled={uploadingTarget === "character"}
                  className="text-[11px] font-medium text-[#A78BFA] hover:text-violet-200"
                >
                  {uploadingTarget === "character"
                    ? "Uploading..."
                    : activeCharacter?.referenceImageUrl
                      ? "Replace"
                      : "Upload"}
                </button>
              </div>

              {activeCharacter?.referenceImageUrl ? (
                <div className="mt-2.5 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxImage({
                        src: activeCharacter.referenceImageUrl!,
                        alt: `${activeCharacter.name} reference`,
                        title: `${activeCharacter.name} — Canonical Reference`,
                        subtitle: "Uncropped canonical character reference image",
                      })
                    }
                    aria-label={`Inspect full reference for ${activeCharacter.name}`}
                    className="group relative flex h-16 w-20 shrink-0 cursor-zoom-in items-center justify-center rounded-lg border border-white/10 bg-[#09090D] p-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6]"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={activeCharacter.referenceImageUrl}
                      alt={`${activeCharacter.name} reference`}
                      className="block h-auto max-h-full w-auto max-w-full rounded object-contain object-center"
                    />
                  </button>
                  <p className="line-clamp-3 text-[11px] leading-relaxed text-zinc-400">
                    {activeCharacter.visualIdentity.overallDescription}
                  </p>
                </div>
              ) : (
                <p className="mt-2 text-[11px] text-zinc-500">
                  No canonical image uploaded for {activeCharacter?.name}. Text
                  profile will still be used, or upload a reference image above.
                </p>
              )}
            </div>

            {/* Optional Environment Reference Preview */}
            <div className="rounded-xl border border-white/[0.07] bg-[#09090D]/80 p-3.5">
              <input
                ref={environmentInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileInput("environment")}
                className="hidden"
              />
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-zinc-200">
                  Optional Environment Reference
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => environmentInputRef.current?.click()}
                    disabled={uploadingTarget === "environment"}
                    className="text-[11px] font-medium text-[#A78BFA] hover:text-violet-200"
                  >
                    {uploadingTarget === "environment"
                      ? "Uploading..."
                      : activeEnvironment?.referenceImageUrl
                        ? "Replace"
                        : "Upload"}
                  </button>
                  {activeEnvironment?.referenceImageUrl && (
                    <button
                      type="button"
                      onClick={() => void handleRemoveEnvironmentRef()}
                      className="text-rose-400 hover:text-rose-300"
                      aria-label="Remove environment reference"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {activeEnvironment?.referenceImageUrl ? (
                <div className="mt-2.5 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxImage({
                        src: activeEnvironment.referenceImageUrl!,
                        alt: activeEnvironment.locationName,
                        title: `${activeEnvironment.locationName} — Environment Reference`,
                        subtitle: "Uncropped environment reference image",
                      })
                    }
                    aria-label={`Inspect full environment reference for ${activeEnvironment.locationName}`}
                    className="flex h-16 w-24 shrink-0 cursor-zoom-in items-center justify-center rounded-lg border border-white/10 bg-[#09090D] p-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6]"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={activeEnvironment.referenceImageUrl}
                      alt={activeEnvironment.locationName}
                      className="block h-auto max-h-full w-auto max-w-full rounded object-contain object-center"
                    />
                  </button>
                  <div className="text-[11px] text-zinc-400">
                    <p className="font-medium text-zinc-200">
                      {activeEnvironment.locationName}
                    </p>
                    <p>{activeEnvironment.lighting}</p>
                  </div>
                </div>
              ) : (
                <p className="mt-1.5 text-[11px] text-zinc-500">
                  {activeEnvironment?.locationName} ({activeEnvironment?.timeOfDay}
                  ) — text environment metadata active.
                </p>
              )}
            </div>

            {/* Generated Frame Upload */}
            <div className="rounded-xl border border-[#8B5CF6]/30 bg-[#09090D] p-3.5">
              <input
                ref={generatedInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileInput("generated")}
                className="hidden"
                aria-label="Upload generated cinematic frame"
              />

              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="font-semibold text-white">
                    Generated Cinematic Frame
                  </span>
                  <p className="text-[11px] text-zinc-400">
                    JPEG, PNG, or WebP · Max 8 MB
                  </p>
                </div>
                {generatedFrameUrl && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => generatedInputRef.current?.click()}
                      disabled={uploadingTarget === "generated"}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#16161F] px-2.5 py-1 text-[11px] text-zinc-200"
                    >
                      <RefreshCw className="h-3 w-3" /> Replace
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleRemoveGeneratedFrame()}
                      className="rounded-lg border border-rose-500/25 bg-rose-500/10 p-1.5 text-rose-300"
                      aria-label="Remove generated frame"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {generatedFrameUrl ? (
                <div className="relative mt-3 flex min-h-[180px] w-full items-center justify-center rounded-lg border border-white/10 bg-[#09090D] p-2">
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxImage({
                        src: generatedFrameUrl,
                        alt: "Uploaded generated frame",
                        title: "Generated Cinematic Frame",
                        subtitle: "Uncropped uploaded frame for audit",
                      })
                    }
                    aria-label="Inspect full generated frame"
                    className="flex w-full cursor-zoom-in items-center justify-center rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6]"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={generatedFrameUrl}
                      alt="Uploaded generated frame"
                      className="block h-auto max-h-[380px] w-auto max-w-full rounded object-contain object-center"
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxImage({
                        src: generatedFrameUrl,
                        alt: "Uploaded generated frame",
                        title: "Generated Cinematic Frame",
                        subtitle: "Uncropped uploaded frame for audit",
                      })
                    }
                    aria-label="Expand generated frame"
                    className="absolute right-1.5 top-1.5 inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#111117]/90 px-2 py-1 text-[11px] font-medium text-zinc-200 hover:border-[#8B5CF6]/50 hover:text-white"
                  >
                    <Maximize2 className="h-3 w-3 text-[#A78BFA]" aria-hidden="true" />
                    <span>Expand</span>
                  </button>
                  {uploadingTarget === "generated" && (
                    <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-black/70">
                      <Loader2 className="h-6 w-6 animate-spin text-[#A78BFA]" />
                    </div>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => generatedInputRef.current?.click()}
                  disabled={uploadingTarget === "generated"}
                  className="mt-3 flex aspect-[16/10] w-full flex-col items-center justify-center rounded-xl border border-dashed border-white/15 bg-[#111117] px-4 text-center transition-colors hover:border-[#8B5CF6]/50"
                >
                  {uploadingTarget === "generated" ? (
                    <Loader2 className="h-6 w-6 animate-spin text-[#A78BFA]" />
                  ) : (
                    <ImagePlus className="h-6 w-6 text-[#A78BFA]" />
                  )}
                  <span className="mt-2.5 text-xs font-medium text-white">
                    {uploadingTarget === "generated"
                      ? "Uploading generated frame..."
                      : "Upload Generated Frame to Audit"}
                  </span>
                  <span className="mt-1 text-[11px] text-zinc-500">
                    Compare against character, environment, and shot plan
                  </span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => void handleAnalyzeContinuity()}
              disabled={!generatedFrameId || isAnalyzing || uploadingTarget !== null}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#8B5CF6] px-4 py-3 text-sm font-medium text-white shadow-sm shadow-[#8B5CF6]/25 transition-colors hover:bg-[#7C3AED] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Auditing Continuity with Gemini...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4" />
                  <span>Analyze Continuity</span>
                </>
              )}
            </button>
          </Card>

          {/* Audit History (Always shown with empty state or independent audit entries) */}
          <Card className="p-5">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
              <div className="flex items-center gap-2">
                <History className="h-3.5 w-3.5 text-[#A78BFA]" />
                <span>Audit History ({reports.length})</span>
              </div>
              {reports.length > 0 && (
                <span className="text-[10px] font-normal normal-case text-zinc-500">
                  Select an entry to inspect
                </span>
              )}
            </div>

            {reports.length === 0 ? (
              <div className="mt-3 rounded-xl border border-dashed border-white/10 bg-[#09090D]/60 p-4 text-center text-xs text-zinc-500">
                No continuity audits recorded yet. Upload a generated frame and
                run an audit to build independent, timestamped history.
              </div>
            ) : (
              <div className="mt-3 max-h-[380px] space-y-2 overflow-y-auto pr-1">
                {reports.map((rep) => {
                  const isSelected = activeReport?.id === rep.id;
                  const sceneNumLabel = rep.sceneNumber
                    ? `Scene ${rep.sceneNumber}`
                    : rep.sceneId;
                  return (
                    <button
                      key={rep.id}
                      type="button"
                      onClick={() => {
                        setErrorMsg(null);
                        setSelectedReportId(rep.id);
                      }}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl border p-2.5 text-left text-xs transition-colors ${
                        isSelected
                          ? "border-[#8B5CF6]/55 bg-[#16161F]"
                          : "border-white/[0.06] bg-[#09090D]/60 hover:border-white/15"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={rep.generatedFrameImageUrl}
                          alt={`Audit ${rep.id} thumbnail`}
                          className="h-11 w-14 shrink-0 rounded border border-white/10 bg-[#09090D] p-0.5 object-contain"
                        />
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="truncate font-medium text-white">
                              {rep.characterName} · {sceneNumLabel} Shot{" "}
                              {rep.shotNumber}
                            </span>
                            <span className="font-mono text-[10px] text-zinc-500">
                              #{rep.id.slice(-6)}
                            </span>
                          </div>
                          <p className="truncate text-[10px] text-zinc-400">
                            {rep.projectName ??
                              project.analysis?.title ??
                              project.id}{" "}
                            · {rep.analysis.metrics.issue_count}{" "}
                            {rep.analysis.metrics.issue_count === 1
                              ? "issue"
                              : "issues"}{" "}
                            · {rep.model}
                          </p>
                          <p className="inline-flex items-center gap-1 text-[10px] text-zinc-500">
                            <Clock className="h-2.5 w-2.5" />
                            {new Date(rep.createdAt).toLocaleString()}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          rep.analysis.overall_status === "pass"
                            ? "bg-emerald-500/15 text-emerald-300"
                            : rep.analysis.overall_status === "warning"
                              ? "bg-amber-500/15 text-amber-300"
                              : "bg-rose-500/15 text-rose-300"
                        }`}
                      >
                        {rep.analysis.overall_status}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </Card>
        </div>

        {/* RIGHT COLUMN — ANALYSIS RESULTS */}
        <div className="lg:col-span-7">
          {isAnalyzing ? (
            <div className="space-y-4">
              <div className="h-36 animate-pulse rounded-2xl border border-white/[0.06] bg-[#111117]" />
              <div className="h-56 animate-pulse rounded-2xl border border-white/[0.06] bg-[#111117]" />
              <div className="h-48 animate-pulse rounded-2xl border border-white/[0.06] bg-[#111117]" />
            </div>
          ) : !activeReport ? (
            <Card className="px-6 py-16 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#8B5CF6]/30 bg-[#8B5CF6]/10 text-[#A78BFA]">
                <ShieldCheck className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="mt-4 text-base font-semibold text-white">
                Ready for Continuity Inspection
              </h2>
              <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-zinc-400">
                Select a scene, storyboard shot, and target character on the
                left, upload a generated cinematic frame, and click{" "}
                <span className="font-medium text-zinc-200">
                  Analyze Continuity
                </span>{" "}
                to audit appearance, wardrobe, accessories, lighting, and
                environment consistency.
              </p>
            </Card>
          ) : (
            <ContinuityReportView key={activeReport.id} report={activeReport} />
          )}
        </div>
      </div>

      <ImageLightbox
        isOpen={Boolean(lightboxImage)}
        src={lightboxImage?.src ?? null}
        alt={lightboxImage?.alt ?? "Reference image"}
        title={lightboxImage?.title}
        subtitle={lightboxImage?.subtitle}
        onClose={() => setLightboxImage(null)}
      />
    </div>
  );
}
