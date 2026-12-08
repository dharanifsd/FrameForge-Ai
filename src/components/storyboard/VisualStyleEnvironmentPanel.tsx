"use client";

import { useRef, useState, type ChangeEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ImagePlus,
  Loader2,
  MapPin,
  Maximize2,
  Palette,
  Save,
  Trash2,
} from "lucide-react";
import { Card } from "@/components/ui/Card";
import { ImageLightbox } from "@/components/ui/ImageLightbox";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_IMAGE_SIZE_BYTES,
  type AllowedImageMimeType,
} from "@/lib/schemas";
import type {
  AnalyzeErrorResponse,
  EnvironmentProfile,
  ProjectVisualStyle,
  UploadImageSuccessResponse,
} from "@/types/film";

interface VisualStyleEnvironmentPanelProps {
  visualStyle: ProjectVisualStyle;
  environment: EnvironmentProfile | null;
  onStyleSaved: (style: ProjectVisualStyle) => void;
  onEnvironmentSaved: (env: EnvironmentProfile) => void;
}

const STYLE_PRESETS = [
  "Cinematic Realism",
  "Naturalistic 35mm Drama",
  "Neo-Noir Low-Key",
  "Anamorphic Golden Hour",
] as const;

export function VisualStyleEnvironmentPanel({
  visualStyle,
  environment,
  onStyleSaved,
  onEnvironmentSaved,
}: VisualStyleEnvironmentPanelProps) {
  const [styleDraft, setStyleDraft] = useState<ProjectVisualStyle>(visualStyle);
  const [envDraft, setEnvDraft] = useState<EnvironmentProfile | null>(
    environment
  );
  const [propsInput, setPropsInput] = useState(
    environment?.importantProps.join(", ") ?? ""
  );
  const [savingStyle, setSavingStyle] = useState(false);
  const [savingEnv, setSavingEnv] = useState(false);
  const [uploadingEnvImg, setUploadingEnvImg] = useState(false);
  const [isEnvPreviewOpen, setIsEnvPreviewOpen] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleSaveStyle = async () => {
    setError(null);
    setFeedback(null);
    setSavingStyle(true);
    try {
      const res = await fetch("/api/project/style", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(styleDraft),
      });
      const data = (await res.json()) as
        | { visualStyle: ProjectVisualStyle }
        | AnalyzeErrorResponse;
      if (!res.ok) {
        setError((data as AnalyzeErrorResponse).error || "Failed to save style.");
        return;
      }
      onStyleSaved((data as { visualStyle: ProjectVisualStyle }).visualStyle);
      setFeedback("Project visual style saved.");
    } catch {
      setError("Network error while saving visual style.");
    } finally {
      setSavingStyle(false);
    }
  };

  const handleSaveEnvironment = async () => {
    if (!envDraft) return;
    setError(null);
    setFeedback(null);
    setSavingEnv(true);

    const importantProps = propsInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      const res = await fetch(
        `/api/environments/${encodeURIComponent(envDraft.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            interiorOrExterior: envDraft.interiorOrExterior,
            timeOfDay: envDraft.timeOfDay,
            architecturalCharacteristics: envDraft.architecturalCharacteristics,
            backgroundElements: envDraft.backgroundElements,
            lighting: envDraft.lighting,
            colorPalette: envDraft.colorPalette,
            importantProps,
            notes: envDraft.notes,
          }),
        }
      );
      const data = (await res.json()) as
        | { environment: EnvironmentProfile }
        | AnalyzeErrorResponse;
      if (!res.ok) {
        setError(
          (data as AnalyzeErrorResponse).error ||
            "Failed to save environment profile."
        );
        return;
      }
      const updated = (data as { environment: EnvironmentProfile }).environment;
      setEnvDraft(updated);
      onEnvironmentSaved(updated);
      setFeedback(`Saved environment reference for ${updated.locationName}.`);
    } catch {
      setError("Network error while saving environment.");
    } finally {
      setSavingEnv(false);
    }
  };

  const handleEnvImageUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !envDraft) return;

    setError(null);
    setFeedback(null);

    if (
      !ALLOWED_IMAGE_MIME_TYPES.includes(file.type as AllowedImageMimeType)
    ) {
      setError("Only JPEG, PNG, and WebP images are supported.");
      return;
    }
    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      setError("Environment reference image exceeds 8 MB limit.");
      return;
    }

    setUploadingEnvImg(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("environmentId", envDraft.id);
      const res = await fetch("/api/uploads", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as
        | UploadImageSuccessResponse
        | AnalyzeErrorResponse;
      if (!res.ok) {
        setError((data as AnalyzeErrorResponse).error || "Upload failed.");
        return;
      }
      const uploaded = data as UploadImageSuccessResponse;
      const updated: EnvironmentProfile = {
        ...envDraft,
        referenceImageId: uploaded.imageId,
        referenceImageUrl: uploaded.imageUrl,
        updatedAt: new Date().toISOString(),
      };
      setEnvDraft(updated);
      onEnvironmentSaved(updated);
      setFeedback("Environment reference image attached.");
    } catch {
      setError("Failed to upload environment reference image.");
    } finally {
      setUploadingEnvImg(false);
    }
  };

  const handleRemoveEnvImage = async () => {
    if (!envDraft || !envDraft.referenceImageId) return;
    setError(null);
    setFeedback(null);
    setUploadingEnvImg(true);
    try {
      const res = await fetch(
        `/api/environments/${encodeURIComponent(envDraft.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            referenceImageId: null,
            referenceImageUrl: null,
          }),
        }
      );
      const data = (await res.json()) as
        | { environment: EnvironmentProfile }
        | AnalyzeErrorResponse;
      if (!res.ok) {
        setError((data as AnalyzeErrorResponse).error || "Failed to remove image.");
        return;
      }
      const updated = (data as { environment: EnvironmentProfile }).environment;
      setEnvDraft(updated);
      onEnvironmentSaved(updated);
      setFeedback("Environment reference image removed.");
    } catch {
      setError("Failed to remove environment reference image.");
    } finally {
      setUploadingEnvImg(false);
    }
  };

  return (
    <Card className="p-5">
      {error && (
        <div
          role="alert"
          className="mb-4 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}
      {feedback && (
        <div
          role="status"
          className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>{feedback}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Project Visual Style */}
        <div className="space-y-3 rounded-xl border border-white/[0.07] bg-[#09090D]/70 p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Palette className="h-4 w-4 text-[#A78BFA]" aria-hidden="true" />
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-200">
                Film Visual Style
              </h3>
            </div>
            <button
              type="button"
              onClick={() => void handleSaveStyle()}
              disabled={savingStyle}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#8B5CF6] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#7C3AED] disabled:opacity-50"
            >
              {savingStyle ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span>Save Style</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {STYLE_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() =>
                  setStyleDraft({ ...styleDraft, stylePreset: preset })
                }
                className={`rounded-md border px-2 py-1 text-[11px] transition-colors ${
                  styleDraft.stylePreset === preset
                    ? "border-[#8B5CF6]/50 bg-[#8B5CF6]/20 text-violet-200"
                    : "border-white/10 bg-[#111117] text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {preset}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2">
            <div>
              <label className="text-[11px] text-zinc-400">Style Preset</label>
              <input
                value={styleDraft.stylePreset}
                onChange={(e) =>
                  setStyleDraft({ ...styleDraft, stylePreset: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#111117] px-2.5 py-1.5 text-white focus:border-[#8B5CF6] focus:outline-none"
              />
            </div>
            <div>
              <label className="text-[11px] text-zinc-400">Aspect Ratio</label>
              <input
                value={styleDraft.aspectRatio}
                onChange={(e) =>
                  setStyleDraft({ ...styleDraft, aspectRatio: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#111117] px-2.5 py-1.5 text-white focus:border-[#8B5CF6] focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-[11px] text-zinc-400">Color Palette</label>
              <input
                value={styleDraft.colorPalette}
                onChange={(e) =>
                  setStyleDraft({ ...styleDraft, colorPalette: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#111117] px-2.5 py-1.5 text-white focus:border-[#8B5CF6] focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-[11px] text-zinc-400">
                Lighting Style
              </label>
              <input
                value={styleDraft.lightingStyle}
                onChange={(e) =>
                  setStyleDraft({
                    ...styleDraft,
                    lightingStyle: e.target.value,
                  })
                }
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#111117] px-2.5 py-1.5 text-white focus:border-[#8B5CF6] focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-[11px] text-zinc-400">Camera Look</label>
              <input
                value={styleDraft.cameraLook}
                onChange={(e) =>
                  setStyleDraft({ ...styleDraft, cameraLook: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#111117] px-2.5 py-1.5 text-white focus:border-[#8B5CF6] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Active Scene Environment */}
        <div className="space-y-3 rounded-xl border border-white/[0.07] bg-[#09090D]/70 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-[#A78BFA]" aria-hidden="true" />
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-200">
                Scene Environment:{" "}
                {envDraft ? envDraft.locationName : "Select a scene"}
              </h3>
            </div>
            {envDraft && (
              <button
                type="button"
                onClick={() => void handleSaveEnvironment()}
                disabled={savingEnv}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#16161F] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-[#8B5CF6]/40 hover:text-white disabled:opacity-50"
              >
                {savingEnv ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                <span>Save Environment</span>
              </button>
            )}
          </div>

          {!envDraft ? (
            <p className="text-xs text-zinc-500">
              Select a scene to configure its location lighting, architecture,
              and optional visual reference image.
            </p>
          ) : (
            <div className="space-y-2.5 text-xs">
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleEnvImageUpload}
                className="hidden"
              />
              <div className="flex flex-wrap items-center gap-3 rounded-lg border border-white/[0.06] bg-[#111117] p-2.5">
                {envDraft.referenceImageUrl ? (
                  <button
                    type="button"
                    onClick={() => setIsEnvPreviewOpen(true)}
                    aria-label={`Inspect full environment reference for ${envDraft.locationName}`}
                    className="group relative flex h-16 w-24 shrink-0 cursor-zoom-in items-center justify-center rounded border border-white/10 bg-[#09090D] p-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6]"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={envDraft.referenceImageUrl}
                      alt={envDraft.locationName}
                      className="block h-auto max-h-full w-auto max-w-full rounded object-contain object-center"
                    />
                    <span className="absolute bottom-1 right-1 rounded bg-black/75 p-0.5 text-zinc-200 opacity-0 transition-opacity group-hover:opacity-100">
                      <Maximize2 className="h-2.5 w-2.5" aria-hidden="true" />
                    </span>
                  </button>
                ) : (
                  <div className="flex h-14 w-20 items-center justify-center rounded border border-dashed border-white/15 bg-[#09090D] text-zinc-500">
                    <ImagePlus className="h-4 w-4" />
                  </div>
                )}
                <div className="flex-1">
                  <p className="font-medium text-zinc-200">
                    Environment Reference Image
                  </p>
                  <p className="text-[11px] text-zinc-500">
                    Optional visual setting used during Gemini shot planning.
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    disabled={uploadingEnvImg}
                    className="rounded-lg border border-white/10 bg-[#16161F] px-2.5 py-1.5 text-[11px] font-medium text-zinc-200 hover:border-[#8B5CF6]/40"
                  >
                    {uploadingEnvImg
                      ? "Uploading..."
                      : envDraft.referenceImageUrl
                        ? "Replace"
                        : "Upload"}
                  </button>
                  {envDraft.referenceImageUrl && (
                    <button
                      type="button"
                      onClick={() => void handleRemoveEnvImage()}
                      disabled={uploadingEnvImg}
                      className="rounded-lg border border-rose-500/25 bg-rose-500/10 p-1.5 text-rose-300 hover:bg-rose-500/20"
                      aria-label="Remove environment image"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <label className="text-[11px] text-zinc-400">
                    Architecture
                  </label>
                  <input
                    value={envDraft.architecturalCharacteristics}
                    onChange={(e) =>
                      setEnvDraft({
                        ...envDraft,
                        architecturalCharacteristics: e.target.value,
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-white/10 bg-[#111117] px-2.5 py-1.5 text-white focus:border-[#8B5CF6] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-zinc-400">
                    Background Elements
                  </label>
                  <input
                    value={envDraft.backgroundElements}
                    onChange={(e) =>
                      setEnvDraft({
                        ...envDraft,
                        backgroundElements: e.target.value,
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-white/10 bg-[#111117] px-2.5 py-1.5 text-white focus:border-[#8B5CF6] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-zinc-400">Lighting</label>
                  <input
                    value={envDraft.lighting}
                    onChange={(e) =>
                      setEnvDraft({ ...envDraft, lighting: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-white/10 bg-[#111117] px-2.5 py-1.5 text-white focus:border-[#8B5CF6] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-zinc-400">
                    Color Palette
                  </label>
                  <input
                    value={envDraft.colorPalette}
                    onChange={(e) =>
                      setEnvDraft({
                        ...envDraft,
                        colorPalette: e.target.value,
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-white/10 bg-[#111117] px-2.5 py-1.5 text-white focus:border-[#8B5CF6] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-[11px] text-zinc-400">
                    Important Props (comma-separated)
                  </label>
                  <input
                    value={propsInput}
                    onChange={(e) => setPropsInput(e.target.value)}
                    placeholder="e.g., wooden table, small travel bag, brass lantern"
                    className="mt-1 w-full rounded-lg border border-white/10 bg-[#111117] px-2.5 py-1.5 text-white focus:border-[#8B5CF6] focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <ImageLightbox
        isOpen={isEnvPreviewOpen}
        src={envDraft?.referenceImageUrl ?? null}
        alt={`${envDraft?.locationName ?? "Environment"} reference board`}
        title={`${envDraft?.locationName ?? "Environment"} — Reference Board`}
        subtitle="Uncropped original uploaded environment image"
        onClose={() => setIsEnvPreviewOpen(false)}
      />
    </Card>
  );
}
