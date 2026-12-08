"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  Eye,
  Film,
  ImagePlus,
  Loader2,
  Maximize2,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  User,
  X,
} from "lucide-react";
import { ReconciliationPanel } from "@/components/characters/ReconciliationPanel";
import { StatusBadge } from "@/components/characters/StatusBadge";
import { useProject } from "@/components/providers/ProjectProvider";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { ImageLightbox } from "@/components/ui/ImageLightbox";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_IMAGE_SIZE_BYTES,
  type AllowedImageMimeType,
} from "@/lib/schemas";
import type {
  AccessoryItem,
  AnalyzeErrorResponse,
  AnalyzeReferenceSuccessResponse,
  CharacterProfile,
  ClothingItem,
  UploadImageSuccessResponse,
} from "@/types/film";

interface EditableFormState {
  age: string;
  personality: string;
  role: string;
  relationshipsText: string;
  screenplayDescription: string;
  faceDescription: string;
  hairStyle: string;
  hairColor: string;
  eyeDescription: string;
  skinAppearance: string;
  bodySilhouette: string;
  distinctiveFeaturesText: string;
  overallDescription: string;
  clothing: ClothingItem[];
  accessories: AccessoryItem[];
}

function toEditableState(character: CharacterProfile): EditableFormState {
  return {
    age: character.screenplayIdentity.age ?? "Not specified",
    personality:
      character.screenplayIdentity.personality ?? "Not specified",
    role: character.screenplayIdentity.role ?? "Not specified",
    relationshipsText: character.screenplayIdentity.relationships.join(", "),
    screenplayDescription: character.screenplayIdentity.description,
    faceDescription: character.visualIdentity.faceDescription,
    hairStyle: character.visualIdentity.hairStyle,
    hairColor: character.visualIdentity.hairColor,
    eyeDescription: character.visualIdentity.eyeDescription,
    skinAppearance: character.visualIdentity.skinAppearance,
    bodySilhouette: character.visualIdentity.bodySilhouette,
    distinctiveFeaturesText:
      character.visualIdentity.distinctiveFeatures.join(", "),
    overallDescription: character.visualIdentity.overallDescription,
    clothing: character.visualIdentity.clothing,
    accessories: character.visualIdentity.accessories,
  };
}

export function CharacterDetailView() {
  const params = useParams<{ id: string }>();
  const characterId = typeof params?.id === "string" ? params.id : "";

  const { project, isHydrating, updateCharacterInProject } = useProject();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [fetchedCharacter, setFetchedCharacter] =
    useState<CharacterProfile | null>(null);
  const [loadedDetailId, setLoadedDetailId] = useState<string | null>(null);

  const [isUploading, setIsUploading] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isPreviewExpanded, setIsPreviewExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [draftForm, setDraftForm] = useState<EditableFormState | null>(null);

  const characterFromProject =
    project.characters.find((c) => c.id === characterId) ?? null;
  const character = characterFromProject ?? fetchedCharacter;
  const isLoadingDetail = Boolean(
    characterId && !characterFromProject && loadedDetailId !== characterId
  );
  const form =
    isEditing && draftForm
      ? draftForm
      : character
        ? toEditableState(character)
        : null;

  const setForm = (next: EditableFormState | null) => {
    setDraftForm(next);
  };

  useEffect(() => {
    if (!characterId || characterFromProject) return;

    let cancelled = false;

    fetch(`/api/characters/${encodeURIComponent(characterId)}`, {
      cache: "no-store",
    })
      .then(async (res) => {
        if (!res.ok) return null;
        const data = (await res.json()) as { character: CharacterProfile };
        return data.character;
      })
      .then((char) => {
        if (!cancelled && char) {
          setFetchedCharacter(char);
          updateCharacterInProject(char);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadedDetailId(characterId);
      });

    return () => {
      cancelled = true;
    };
  }, [characterId, characterFromProject, updateCharacterInProject]);

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !character) return;

    setErrorMsg(null);
    setSuccessMsg(null);

    if (
      !ALLOWED_IMAGE_MIME_TYPES.includes(file.type as AllowedImageMimeType)
    ) {
      setErrorMsg(
        "Unsupported file type. Please upload a JPEG, PNG, or WebP image."
      );
      return;
    }

    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      setErrorMsg(
        `File size (${(file.size / (1024 * 1024)).toFixed(1)} MB) exceeds the 8 MB limit.`
      );
      return;
    }

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("characterId", character.id);

      const response = await fetch("/api/uploads", {
        method: "POST",
        body: formData,
      });

      const data = (await response.json()) as
        | UploadImageSuccessResponse
        | AnalyzeErrorResponse;

      if (!response.ok) {
        const err = data as AnalyzeErrorResponse;
        setErrorMsg(err.error || "Image upload failed.");
        return;
      }

      const uploaded = data as UploadImageSuccessResponse;
      const updatedChar: CharacterProfile = {
        ...character,
        referenceImageId: uploaded.imageId,
        referenceImageUrl: uploaded.imageUrl,
        updatedAt: new Date().toISOString(),
      };
      updateCharacterInProject(updatedChar);
      setSuccessMsg(
        "Reference image uploaded. Run AI visual analysis to extract character traits."
      );
    } catch {
      setErrorMsg("Network error while uploading reference image.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleRemoveImage = async () => {
    if (!character || !character.referenceImageId) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsUploading(true);

    try {
      const response = await fetch(
        `/api/characters/${encodeURIComponent(character.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            referenceImageId: null,
            referenceImageUrl: null,
          }),
        }
      );

      const data = (await response.json()) as
        | { character: CharacterProfile }
        | AnalyzeErrorResponse;

      if (!response.ok) {
        setErrorMsg(
          (data as AnalyzeErrorResponse).error || "Failed to remove image."
        );
        return;
      }

      updateCharacterInProject((data as { character: CharacterProfile }).character);
      setSuccessMsg("Reference image removed.");
    } catch {
      setErrorMsg("Unable to remove reference image right now.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleAnalyzeReference = async () => {
    if (!character) return;
    if (!character.referenceImageId) {
      setErrorMsg("Upload a JPEG, PNG, or WebP reference image first.");
      return;
    }

    setErrorMsg(null);
    setSuccessMsg(null);
    setIsAnalyzing(true);

    try {
      const response = await fetch("/api/characters/analyze-reference", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          characterId: character.id,
          imageId: character.referenceImageId,
        }),
      });

      const payload = (await response.json()) as
        | AnalyzeReferenceSuccessResponse
        | AnalyzeErrorResponse;

      if (!response.ok) {
        const err = payload as AnalyzeErrorResponse;
        setErrorMsg(
          err.details ? `${err.error} (${err.details})` : err.error
        );
        return;
      }

      const success = payload as AnalyzeReferenceSuccessResponse;
      updateCharacterInProject(success.character);
      setIsEditing(false);
      setSuccessMsg(
        `Visual reference analyzed with ${success.model} and reconciled against screenplay identity.`
      );
    } catch {
      setErrorMsg("Unable to reach Gemini reference analysis endpoint.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSaveProfile = async (confirmAfterSave = false) => {
    if (!character || !form) return;

    setErrorMsg(null);
    setSuccessMsg(null);
    setIsSaving(true);

    const relationships = form.relationshipsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const distinctiveFeatures = form.distinctiveFeaturesText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const cleanedClothing = form.clothing.filter((c) => c.item.trim() !== "");
    const cleanedAccessories = form.accessories.filter(
      (a) => a.item.trim() !== ""
    );

    try {
      const response = await fetch(
        `/api/characters/${encodeURIComponent(character.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            screenplayIdentity: {
              description:
                form.screenplayDescription.trim() ||
                character.screenplayIdentity.description,
              age: form.age.trim() || "Not specified",
              personality: form.personality.trim() || "Not specified",
              role: form.role.trim() || "Not specified",
              relationships,
            },
            visualIdentity: {
              faceDescription: form.faceDescription.trim() || "Not specified",
              hairStyle: form.hairStyle.trim() || "Not specified",
              hairColor: form.hairColor.trim() || "Not specified",
              eyeDescription: form.eyeDescription.trim() || "Not specified",
              skinAppearance: form.skinAppearance.trim() || "Not specified",
              bodySilhouette: form.bodySilhouette.trim() || "Not specified",
              clothing: cleanedClothing,
              accessories: cleanedAccessories,
              distinctiveFeatures,
              overallDescription:
                form.overallDescription.trim() ||
                character.visualIdentity.overallDescription,
            },
            status: confirmAfterSave ? "confirmed" : character.status,
          }),
        }
      );

      const payload = (await response.json()) as
        | { character: CharacterProfile }
        | AnalyzeErrorResponse;

      if (!response.ok) {
        setErrorMsg(
          (payload as AnalyzeErrorResponse).error ||
            "Failed to save character profile."
        );
        return;
      }

      updateCharacterInProject(
        (payload as { character: CharacterProfile }).character
      );
      setIsEditing(false);
      setSuccessMsg(
        confirmAfterSave
          ? "Character profile confirmed as canonical production identity."
          : "Character profile changes saved."
      );
    } catch {
      setErrorMsg("Network error while saving character profile.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleCopyContinuity = async () => {
    if (!character) return;
    try {
      await navigator.clipboard.writeText(
        character.visualIdentity.overallDescription
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setErrorMsg("Clipboard copy was blocked by the browser.");
    }
  };

  if (isHydrating || isLoadingDetail) {
    return (
      <div className="space-y-6 py-8">
        <div className="h-10 w-48 animate-pulse rounded-lg bg-white/10" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="h-96 animate-pulse rounded-2xl border border-white/[0.06] bg-[#111117] lg:col-span-5" />
          <div className="h-96 animate-pulse rounded-2xl border border-white/[0.06] bg-[#111117] lg:col-span-7" />
        </div>
      </div>
    );
  }

  if (!character || !form) {
    return (
      <div className="py-12">
        <Card className="p-8 text-center">
          <h1 className="text-lg font-semibold text-white">
            Character profile not found
          </h1>
          <p className="mt-2 text-xs text-zinc-400">
            This character may belong to a screenplay that has not been analyzed
            yet.
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <Link
              href="/characters"
              className="rounded-xl border border-white/10 bg-[#16161F] px-4 py-2 text-xs font-medium text-zinc-200 hover:border-[#8B5CF6]/40"
            >
              Back to Characters
            </Link>
            <Link
              href="/"
              className="rounded-xl bg-[#8B5CF6] px-4 py-2 text-xs font-medium text-white hover:bg-[#7C3AED]"
            >
              Screenplay Workspace
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 py-8">
      {/* Top Breadcrumb & Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/[0.06] pb-6">
        <div>
          <Link
            href="/characters"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 transition-colors hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>All Characters</span>
          </Link>

          <div className="mt-3 flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              {character.name}
            </h1>
            <StatusBadge status={character.status} />
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-2">
            {character.screenplayIdentity.scenes.length > 0 ? (
              character.screenplayIdentity.scenes.map((sceneNum) => (
                <Badge key={sceneNum} variant="muted">
                  <Film className="h-3 w-3 text-[#A78BFA]" aria-hidden="true" />
                  Scene {sceneNum}
                </Badge>
              ))
            ) : (
              <span className="text-xs text-zinc-500">
                No direct scene references matched
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isEditing ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setIsEditing(false);
                  setForm(toEditableState(character));
                }}
                disabled={isSaving}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#16161F] px-3.5 py-2 text-xs font-medium text-zinc-300 hover:text-white"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Cancel</span>
              </button>
              <button
                type="button"
                onClick={() => void handleSaveProfile(false)}
                disabled={isSaving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#8B5CF6] px-4 py-2 text-xs font-medium text-white hover:bg-[#7C3AED] disabled:opacity-50"
              >
                {isSaving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                <span>Save Changes</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  setDraftForm(toEditableState(character));
                  setIsEditing(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#16161F] px-3.5 py-2 text-xs font-medium text-zinc-200 transition-colors hover:border-[#8B5CF6]/40 hover:text-white"
              >
                <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Edit Profile</span>
              </button>
              <button
                type="button"
                onClick={() => void handleSaveProfile(true)}
                disabled={isSaving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-emerald-500 disabled:opacity-50"
              >
                {isSaving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                )}
                <span>
                  {character.status === "confirmed"
                    ? "Confirmed"
                    : "Confirm Profile"}
                </span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Notifications */}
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

      {/* Main Two-Column Layout */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* LEFT COLUMN: C. REFERENCE IMAGE */}
        <div className="space-y-6 lg:col-span-5">
          <Card className="p-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  Reference Image
                </h2>
                <p className="text-xs text-zinc-400">
                  JPEG, PNG, or WebP · Max 8 MB
                </p>
              </div>
              {character.referenceImageUrl && (
                <Badge variant="violet">Attached</Badge>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              className="hidden"
              aria-label="Upload character reference image"
            />

            <div className="mt-4 flex w-full items-center justify-center overflow-visible rounded-xl border border-white/[0.08] bg-[#09090D] p-3">
              {character.referenceImageUrl ? (
                <div className="group relative flex min-h-[260px] w-full items-center justify-center">
                  <button
                    type="button"
                    onClick={() => setIsPreviewExpanded(true)}
                    aria-label={`Inspect full ${character.name} reference image`}
                    className="flex w-full cursor-zoom-in items-center justify-center rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6]"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={character.referenceImageUrl}
                      alt={`${character.name} reference preview`}
                      className="block h-auto max-h-[600px] w-auto max-w-full rounded-lg object-contain object-center"
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsPreviewExpanded(true)}
                    aria-label="Expand reference image"
                    className="absolute right-1.5 top-1.5 inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#111117]/90 px-2 py-1 text-[11px] font-medium text-zinc-200 shadow-sm backdrop-blur-xs transition-colors hover:border-[#8B5CF6]/50 hover:text-white"
                  >
                    <Maximize2 className="h-3 w-3 text-[#A78BFA]" aria-hidden="true" />
                    <span>Expand</span>
                  </button>
                  {(isUploading || isAnalyzing) && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center rounded-xl bg-black/70 backdrop-blur-xs">
                      <Loader2 className="h-7 w-7 animate-spin text-[#A78BFA]" />
                      <p className="mt-2 text-xs font-medium text-white">
                        {isUploading
                          ? "Uploading reference image..."
                          : "Analyzing visible features with Gemini Vision..."}
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploading}
                  className="flex aspect-[4/5] w-full flex-col items-center justify-center px-6 text-center transition-colors hover:bg-white/[0.02]"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#8B5CF6]/30 bg-[#8B5CF6]/10 text-[#A78BFA]">
                    {isUploading ? (
                      <Loader2 className="h-6 w-6 animate-spin" />
                    ) : (
                      <ImagePlus className="h-6 w-6" />
                    )}
                  </div>
                  <p className="mt-4 text-sm font-medium text-white">
                    {isUploading
                      ? "Uploading image..."
                      : "Upload Reference Image"}
                  </p>
                  <p className="mt-1.5 max-w-xs text-xs text-zinc-400">
                    Choose a clear character photo or concept frame (JPEG, PNG,
                    WebP up to 8 MB).
                  </p>
                </button>
              )}
            </div>

            <div className="mt-4 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading || isAnalyzing}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[#16161F] px-3.5 py-2.5 text-xs font-medium text-zinc-200 transition-colors hover:border-[#8B5CF6]/40 hover:text-white disabled:opacity-50"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {character.referenceImageUrl ? "Replace Image" : "Select Image"}
                </span>
              </button>

              {character.referenceImageUrl && (
                <button
                  type="button"
                  onClick={() => void handleRemoveImage()}
                  disabled={isUploading || isAnalyzing}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-200 transition-colors hover:bg-rose-500/20 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Remove</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => void handleAnalyzeReference()}
              disabled={
                !character.referenceImageUrl || isUploading || isAnalyzing
              }
              className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#8B5CF6] px-4 py-2.5 text-sm font-medium text-white shadow-sm shadow-[#8B5CF6]/25 transition-colors hover:bg-[#7C3AED] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Analyzing Reference Image...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>Analyze Image with AI</span>
                </>
              )}
            </button>
          </Card>
        </div>

        {/* RIGHT COLUMN: A. SCREENPLAY IDENTITY, B. VISUAL IDENTITY, RECONCILIATION, D. CONTINUITY */}
        <div className="space-y-6 lg:col-span-7">
          {/* A. SCREENPLAY IDENTITY */}
          <Card className="p-5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#16161F] text-[#A78BFA]">
                <User className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-white">
                  Screenplay Identity
                </h2>
                <p className="text-xs text-zinc-400">
                  Narrative details grounded in the screenplay
                </p>
              </div>
            </div>

            {isEditing ? (
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-[11px] font-medium text-zinc-400">
                    Age
                  </label>
                  <input
                    value={form.age}
                    onChange={(e) =>
                      setForm({ ...form, age: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-white/10 bg-[#09090D] px-3 py-2 text-xs text-white focus:border-[#8B5CF6] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-medium text-zinc-400">
                    Role in Story
                  </label>
                  <input
                    value={form.role}
                    onChange={(e) =>
                      setForm({ ...form, role: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-white/10 bg-[#09090D] px-3 py-2 text-xs text-white focus:border-[#8B5CF6] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-medium text-zinc-400">
                    Personality
                  </label>
                  <input
                    value={form.personality}
                    onChange={(e) =>
                      setForm({ ...form, personality: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-white/10 bg-[#09090D] px-3 py-2 text-xs text-white focus:border-[#8B5CF6] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-medium text-zinc-400">
                    Relationships (comma-separated)
                  </label>
                  <input
                    value={form.relationshipsText}
                    onChange={(e) =>
                      setForm({ ...form, relationshipsText: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-white/10 bg-[#09090D] px-3 py-2 text-xs text-white focus:border-[#8B5CF6] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-[11px] font-medium text-zinc-400">
                    Original Screenplay Description
                  </label>
                  <textarea
                    rows={3}
                    value={form.screenplayDescription}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        screenplayDescription: e.target.value,
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-white/10 bg-[#09090D] px-3 py-2 text-xs text-white focus:border-[#8B5CF6] focus:outline-none"
                  />
                </div>
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                <p className="text-xs leading-relaxed text-zinc-200">
                  {character.screenplayIdentity.description}
                </p>

                <dl className="grid grid-cols-1 gap-3 border-t border-white/[0.06] pt-4 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="text-zinc-500">Age</dt>
                    <dd className="mt-0.5 text-zinc-200">
                      {character.screenplayIdentity.age ?? "Not specified"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-zinc-500">Role in Story</dt>
                    <dd className="mt-0.5 text-zinc-200">
                      {character.screenplayIdentity.role ?? "Not specified"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-zinc-500">Personality</dt>
                    <dd className="mt-0.5 text-zinc-200">
                      {character.screenplayIdentity.personality ??
                        "Not specified"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-zinc-500">Relationships</dt>
                    <dd className="mt-1 flex flex-wrap gap-1.5">
                      {character.screenplayIdentity.relationships.length > 0 ? (
                        character.screenplayIdentity.relationships.map(
                          (rel, i) => (
                            <Badge key={`${rel}-${i}`} variant="default">
                              {rel}
                            </Badge>
                          )
                        )
                      ) : (
                        <span className="italic text-zinc-500">
                          Not specified
                        </span>
                      )}
                    </dd>
                  </div>
                </dl>
              </div>
            )}
          </Card>

          {/* B. VISUAL IDENTITY */}
          <Card className="p-5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#16161F] text-[#A78BFA]">
                <Eye className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-white">
                  Visual Identity
                </h2>
                <p className="text-xs text-zinc-400">
                  Observable facial, hair, wardrobe, and physical reference
                  attributes
                </p>
              </div>
            </div>

            {isAnalyzing ? (
              <div className="mt-4 space-y-3">
                {[1, 2, 3].map((row) => (
                  <div
                    key={row}
                    className="h-12 animate-pulse rounded-xl bg-white/[0.05]"
                  />
                ))}
              </div>
            ) : isEditing ? (
              <div className="mt-4 space-y-4 text-xs">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-[11px] font-medium text-zinc-400">
                      Face Description
                    </label>
                    <input
                      value={form.faceDescription}
                      onChange={(e) =>
                        setForm({ ...form, faceDescription: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-white/10 bg-[#09090D] px-3 py-2 text-white focus:border-[#8B5CF6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-zinc-400">
                      Eye Description
                    </label>
                    <input
                      value={form.eyeDescription}
                      onChange={(e) =>
                        setForm({ ...form, eyeDescription: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-white/10 bg-[#09090D] px-3 py-2 text-white focus:border-[#8B5CF6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-zinc-400">
                      Hair Style
                    </label>
                    <input
                      value={form.hairStyle}
                      onChange={(e) =>
                        setForm({ ...form, hairStyle: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-white/10 bg-[#09090D] px-3 py-2 text-white focus:border-[#8B5CF6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-zinc-400">
                      Hair Color
                    </label>
                    <input
                      value={form.hairColor}
                      onChange={(e) =>
                        setForm({ ...form, hairColor: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-white/10 bg-[#09090D] px-3 py-2 text-white focus:border-[#8B5CF6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-zinc-400">
                      Skin Appearance (neutral)
                    </label>
                    <input
                      value={form.skinAppearance}
                      onChange={(e) =>
                        setForm({ ...form, skinAppearance: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-white/10 bg-[#09090D] px-3 py-2 text-white focus:border-[#8B5CF6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-zinc-400">
                      Body Silhouette
                    </label>
                    <input
                      value={form.bodySilhouette}
                      onChange={(e) =>
                        setForm({ ...form, bodySilhouette: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-white/10 bg-[#09090D] px-3 py-2 text-white focus:border-[#8B5CF6] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-medium text-zinc-400">
                    Distinctive Features (comma-separated)
                  </label>
                  <input
                    value={form.distinctiveFeaturesText}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        distinctiveFeaturesText: e.target.value,
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-white/10 bg-[#09090D] px-3 py-2 text-white focus:border-[#8B5CF6] focus:outline-none"
                  />
                </div>

                {/* Editable Clothing */}
                <div className="space-y-2 border-t border-white/[0.06] pt-3">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-zinc-300">Clothing</span>
                    <button
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          clothing: [
                            ...form.clothing,
                            { item: "", color: "", material: "", details: "" },
                          ],
                        })
                      }
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#A78BFA] hover:text-violet-200"
                    >
                      <Plus className="h-3 w-3" /> Add Garment
                    </button>
                  </div>
                  {form.clothing.map((cloth, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-2 gap-2 rounded-lg border border-white/10 bg-[#09090D] p-2.5 sm:grid-cols-4"
                    >
                      <input
                        placeholder="Item"
                        value={cloth.item}
                        onChange={(e) => {
                          const next = [...form.clothing];
                          next[idx] = { ...cloth, item: e.target.value };
                          setForm({ ...form, clothing: next });
                        }}
                        className="rounded border border-white/10 bg-[#111117] px-2 py-1 text-white"
                      />
                      <input
                        placeholder="Color"
                        value={cloth.color}
                        onChange={(e) => {
                          const next = [...form.clothing];
                          next[idx] = { ...cloth, color: e.target.value };
                          setForm({ ...form, clothing: next });
                        }}
                        className="rounded border border-white/10 bg-[#111117] px-2 py-1 text-white"
                      />
                      <input
                        placeholder="Material"
                        value={cloth.material}
                        onChange={(e) => {
                          const next = [...form.clothing];
                          next[idx] = { ...cloth, material: e.target.value };
                          setForm({ ...form, clothing: next });
                        }}
                        className="rounded border border-white/10 bg-[#111117] px-2 py-1 text-white"
                      />
                      <div className="flex gap-1">
                        <input
                          placeholder="Details"
                          value={cloth.details}
                          onChange={(e) => {
                            const next = [...form.clothing];
                            next[idx] = { ...cloth, details: e.target.value };
                            setForm({ ...form, clothing: next });
                          }}
                          className="min-w-0 flex-1 rounded border border-white/10 bg-[#111117] px-2 py-1 text-white"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setForm({
                              ...form,
                              clothing: form.clothing.filter(
                                (_, i) => i !== idx
                              ),
                            })
                          }
                          className="px-1.5 text-rose-400 hover:text-rose-300"
                          aria-label="Remove garment"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Editable Accessories */}
                <div className="space-y-2 border-t border-white/[0.06] pt-3">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-zinc-300">
                      Accessories
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          accessories: [
                            ...form.accessories,
                            { item: "", color: "", details: "" },
                          ],
                        })
                      }
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#A78BFA] hover:text-violet-200"
                    >
                      <Plus className="h-3 w-3" /> Add Accessory
                    </button>
                  </div>
                  {form.accessories.map((acc, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-1 gap-2 rounded-lg border border-white/10 bg-[#09090D] p-2.5 sm:grid-cols-3"
                    >
                      <input
                        placeholder="Item"
                        value={acc.item}
                        onChange={(e) => {
                          const next = [...form.accessories];
                          next[idx] = { ...acc, item: e.target.value };
                          setForm({ ...form, accessories: next });
                        }}
                        className="rounded border border-white/10 bg-[#111117] px-2 py-1 text-white"
                      />
                      <input
                        placeholder="Color"
                        value={acc.color}
                        onChange={(e) => {
                          const next = [...form.accessories];
                          next[idx] = { ...acc, color: e.target.value };
                          setForm({ ...form, accessories: next });
                        }}
                        className="rounded border border-white/10 bg-[#111117] px-2 py-1 text-white"
                      />
                      <div className="flex gap-1">
                        <input
                          placeholder="Details"
                          value={acc.details}
                          onChange={(e) => {
                            const next = [...form.accessories];
                            next[idx] = { ...acc, details: e.target.value };
                            setForm({ ...form, accessories: next });
                          }}
                          className="min-w-0 flex-1 rounded border border-white/10 bg-[#111117] px-2 py-1 text-white"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setForm({
                              ...form,
                              accessories: form.accessories.filter(
                                (_, i) => i !== idx
                              ),
                            })
                          }
                          className="px-1.5 text-rose-400 hover:text-rose-300"
                          aria-label="Remove accessory"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="mt-4 space-y-4 text-xs">
                <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-white/[0.06] bg-[#09090D]/70 p-3">
                    <dt className="text-[11px] font-medium text-zinc-500">
                      Face Description
                    </dt>
                    <dd className="mt-1 text-zinc-200">
                      {character.visualIdentity.faceDescription}
                    </dd>
                  </div>
                  <div className="rounded-xl border border-white/[0.06] bg-[#09090D]/70 p-3">
                    <dt className="text-[11px] font-medium text-zinc-500">
                      Eye Description
                    </dt>
                    <dd className="mt-1 text-zinc-200">
                      {character.visualIdentity.eyeDescription}
                    </dd>
                  </div>
                  <div className="rounded-xl border border-white/[0.06] bg-[#09090D]/70 p-3">
                    <dt className="text-[11px] font-medium text-zinc-500">
                      Hair Style & Color
                    </dt>
                    <dd className="mt-1 text-zinc-200">
                      {character.visualIdentity.hairStyle} ·{" "}
                      {character.visualIdentity.hairColor}
                    </dd>
                  </div>
                  <div className="rounded-xl border border-white/[0.06] bg-[#09090D]/70 p-3">
                    <dt className="text-[11px] font-medium text-zinc-500">
                      Skin Appearance
                    </dt>
                    <dd className="mt-1 text-zinc-200">
                      {character.visualIdentity.skinAppearance}
                    </dd>
                  </div>
                  <div className="rounded-xl border border-white/[0.06] bg-[#09090D]/70 p-3 sm:col-span-2">
                    <dt className="text-[11px] font-medium text-zinc-500">
                      Body Silhouette
                    </dt>
                    <dd className="mt-1 text-zinc-200">
                      {character.visualIdentity.bodySilhouette}
                    </dd>
                  </div>
                </dl>

                {/* Clothing */}
                <div>
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                    Clothing
                  </h3>
                  {character.visualIdentity.clothing.length > 0 ? (
                    <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {character.visualIdentity.clothing.map((item, idx) => (
                        <div
                          key={`${item.item}-${idx}`}
                          className="rounded-xl border border-white/[0.06] bg-[#16161F]/70 p-3"
                        >
                          <p className="font-medium text-white">{item.item}</p>
                          <p className="mt-0.5 text-[11px] text-zinc-400">
                            {item.color} · {item.material}
                          </p>
                          {item.details && (
                            <p className="mt-1 text-[11px] text-zinc-300">
                              {item.details}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-1.5 italic text-zinc-500">
                      No clothing items recorded yet.
                    </p>
                  )}
                </div>

                {/* Accessories */}
                <div>
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                    Accessories
                  </h3>
                  {character.visualIdentity.accessories.length > 0 ? (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {character.visualIdentity.accessories.map((acc, idx) => (
                        <Badge key={`${acc.item}-${idx}`} variant="default">
                          {acc.color && acc.color !== "Not specified"
                            ? `${acc.color} ${acc.item}`
                            : acc.item}
                          {acc.details ? ` — ${acc.details}` : ""}
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-1.5 italic text-zinc-500">
                      No accessories recorded yet.
                    </p>
                  )}
                </div>

                {/* Distinctive Features */}
                <div>
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                    Distinctive Visual Features
                  </h3>
                  {character.visualIdentity.distinctiveFeatures.length > 0 ? (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {character.visualIdentity.distinctiveFeatures.map(
                        (feat, idx) => (
                          <Badge key={`${feat}-${idx}`} variant="violet">
                            {feat}
                          </Badge>
                        )
                      )}
                    </div>
                  ) : (
                    <p className="mt-1.5 italic text-zinc-500">
                      None observed or specified.
                    </p>
                  )}
                </div>

                {/* AI Confidence Notes */}
                {character.visualIdentity.confidenceNotes.length > 0 && (
                  <div className="rounded-xl border border-white/[0.06] bg-[#09090D]/60 p-3">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                      Observation & Confidence Notes
                    </h3>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[11px] text-zinc-400">
                      {character.visualIdentity.confidenceNotes.map(
                        (note, idx) => (
                          <li key={idx}>{note}</li>
                        )
                      )}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </Card>

          {/* RECONCILIATION REPORT */}
          <ReconciliationPanel reconciliation={character.reconciliation} />

          {/* D. CHARACTER CONTINUITY PROFILE */}
          <Card className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  Character Continuity Profile
                </h2>
                <p className="text-xs text-zinc-400">
                  Consolidated visual description for storyboard & generation
                  prompts
                </p>
              </div>

              <button
                type="button"
                onClick={() => void handleCopyContinuity()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#16161F] px-3.5 py-2 text-xs font-medium text-zinc-200 transition-colors hover:border-[#8B5CF6]/40 hover:text-white"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy Description</span>
                  </>
                )}
              </button>
            </div>

            {isEditing ? (
              <textarea
                rows={4}
                value={form.overallDescription}
                onChange={(e) =>
                  setForm({ ...form, overallDescription: e.target.value })
                }
                className="mt-4 w-full rounded-xl border border-white/10 bg-[#09090D] p-3.5 text-xs leading-relaxed text-zinc-100 focus:border-[#8B5CF6] focus:outline-none"
              />
            ) : (
              <div className="mt-4 rounded-xl border border-[#8B5CF6]/25 bg-[#16161F]/80 p-4 text-xs leading-relaxed text-zinc-200">
                {character.visualIdentity.overallDescription}
              </div>
            )}
          </Card>
        </div>
      </div>

      <ImageLightbox
        isOpen={isPreviewExpanded}
        src={character.referenceImageUrl ?? null}
        alt={`${character.name} full reference sheet`}
        title={`${character.name} — Canonical Reference Sheet`}
        subtitle="Uncropped original uploaded visual reference"
        onClose={() => setIsPreviewExpanded(false)}
      />
    </div>
  );
}
