"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Aperture,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Edit3,
  Film,
  Loader2,
  Move,
  RefreshCw,
  Save,
  Sparkles,
  User,
  Video,
  Volume2,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import type { CharacterProfile, StoryboardShot } from "@/types/film";

interface StoryboardShotCardProps {
  shot: StoryboardShot;
  projectCharacters: CharacterProfile[];
  onSaveShot: (updated: StoryboardShot) => Promise<boolean>;
  onRegenerateShot: (shotId: string, confirmOverwrite?: boolean) => Promise<void>;
  isRegenerating: boolean;
}

export function StoryboardShotCard({
  shot,
  projectCharacters,
  onSaveShot,
  onRegenerateShot,
  isRegenerating,
}: StoryboardShotCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState<StoryboardShot>(shot);
  const [continuityText, setContinuityText] = useState(
    shot.continuityNotes.join("\n")
  );
  const [isSaving, setIsSaving] = useState(false);
  const [confirmRegen, setConfirmRegen] = useState(false);
  const [copiedType, setCopiedType] = useState<"image" | "video" | null>(null);

  const handleCopy = async (text: string, type: "image" | "video") => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const el = document.createElement("textarea");
        el.value = text;
        el.style.position = "fixed";
        el.style.opacity = "0";
        document.body.appendChild(el);
        el.select();
        document.execCommand("copy");
        document.body.removeChild(el);
      }
      setCopiedType(type);
      setTimeout(() => setCopiedType(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleOpenEdit = () => {
    setDraft(shot);
    setContinuityText(shot.continuityNotes.join("\n"));
    setExpanded(true);
    setIsEditing(true);
  };

  const handleSave = async () => {
    setIsSaving(true);
    const continuityNotes = continuityText
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);

    const ok = await onSaveShot({
      ...draft,
      continuityNotes:
        continuityNotes.length > 0 ? continuityNotes : ["No notes"],
    });
    setIsSaving(false);
    if (ok) {
      setIsEditing(false);
    }
  };

  const handleTriggerRegen = async () => {
    if (shot.userEdited && !confirmRegen) {
      setConfirmRegen(true);
      return;
    }
    const confirmed = confirmRegen;
    setConfirmRegen(false);
    await onRegenerateShot(shot.id, confirmed);
  };

  return (
    <Card className="overflow-hidden">
      {/* Shot Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] bg-[#16161F]/70 px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg border border-[#8B5CF6]/40 bg-[#8B5CF6]/20 px-2.5 py-1 font-mono text-xs font-semibold text-violet-200">
            SHOT {shot.shotNumber}
          </span>
          <Badge variant="default">
            <Camera className="h-3 w-3 text-[#A78BFA]" aria-hidden="true" />
            {shot.shotType}
          </Badge>
          <Badge variant="muted">
            <Video className="h-3 w-3" aria-hidden="true" />
            {shot.cameraAngle}
          </Badge>
          <Badge variant="muted">
            <Move className="h-3 w-3" aria-hidden="true" />
            {shot.cameraMovement}
          </Badge>
          <Badge variant="muted">
            <Aperture className="h-3 w-3" aria-hidden="true" />
            {shot.lensSuggestion}
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="violet">Prompt-Ready Card</Badge>
          {shot.userEdited && (
            <Badge className="border-amber-500/35 bg-amber-500/15 text-amber-300">
              Edited
            </Badge>
          )}
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#111117] px-2.5 py-1 text-xs font-medium text-zinc-300 hover:border-[#8B5CF6]/40 hover:text-white"
          >
            <span>{expanded ? "Collapse" : "Prompts & Edit"}</span>
            {expanded ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Main Shot Body */}
      <div className="space-y-4 p-5">
        {/* Purpose, Composition & Character References */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-1.5">
            <p className="text-xs font-medium text-violet-300">
              Purpose: <span className="text-zinc-200">{shot.shotPurpose}</span>
            </p>
            <p className="text-xs text-zinc-300">
              <span className="font-medium text-zinc-400">Composition:</span>{" "}
              {shot.composition}
            </p>
            <p className="text-xs text-zinc-200">
              <span className="font-medium text-zinc-400">Action:</span>{" "}
              {shot.characterActions}
            </p>
          </div>

          {/* Character Reference Badges */}
          <div className="flex flex-wrap gap-1.5">
            {shot.characters.map((charName) => {
              const matched = projectCharacters.find(
                (c) =>
                  c.name.trim().toLowerCase() === charName.trim().toLowerCase()
              );
              const isConfirmed = matched?.status === "confirmed";
              return (
                <span
                  key={charName}
                  title={
                    isConfirmed
                      ? "Confirmed character reference applied"
                      : "Character profile not yet confirmed"
                  }
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                    isConfirmed
                      ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-300"
                      : "border-amber-500/35 bg-amber-500/10 text-amber-300"
                  }`}
                >
                  <User className="h-3 w-3" aria-hidden="true" />
                  <span>{charName}</span>
                  <span className="text-[10px] opacity-80">
                    {isConfirmed ? "Confirmed" : "Unconfirmed"}
                  </span>
                </span>
              );
            })}
          </div>
        </div>

        {/* Dialogue & Sound */}
        <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
          <div className="rounded-xl border border-white/[0.06] bg-[#09090D]/70 p-3">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
              Dialogue
            </span>
            <p className="mt-1 text-zinc-200">{shot.dialogue}</p>
          </div>
          <div className="rounded-xl border border-white/[0.06] bg-[#09090D]/70 p-3">
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
              <Volume2 className="h-3 w-3" aria-hidden="true" />
              Sound Design
            </span>
            <p className="mt-1 text-zinc-200">{shot.soundDesign}</p>
          </div>
        </div>

        {/* Start Frame & End Frame Side-by-Side */}
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {(
            [
              { label: "Start Frame", frame: shot.startFrame },
              { label: "End Frame", frame: shot.endFrame },
            ] as const
          ).map(({ label, frame }) => (
            <div
              key={label}
              className="rounded-xl border border-white/[0.07] bg-[#09090D]/80 p-3.5 text-xs"
            >
              <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#A78BFA]">
                  {label}
                </span>
                <span className="text-[10px] text-zinc-500">
                  Prompt Blueprint
                </span>
              </div>
              <p className="mt-2.5 leading-relaxed text-zinc-100">
                {frame.description}
              </p>
              <dl className="mt-3 space-y-1.5 text-[11px]">
                <div>
                  <dt className="inline font-medium text-zinc-500">
                    Composition:{" "}
                  </dt>
                  <dd className="inline text-zinc-300">{frame.composition}</dd>
                </div>
                <div>
                  <dt className="inline font-medium text-zinc-500">
                    Positions:{" "}
                  </dt>
                  <dd className="inline text-zinc-300">
                    {frame.characterPositions}
                  </dd>
                </div>
                <div>
                  <dt className="inline font-medium text-zinc-500">
                    Environment:{" "}
                  </dt>
                  <dd className="inline text-zinc-300">
                    {frame.environmentDetails}
                  </dd>
                </div>
                <div>
                  <dt className="inline font-medium text-zinc-500">
                    Lighting:{" "}
                  </dt>
                  <dd className="inline text-zinc-300">{frame.lighting}</dd>
                </div>
              </dl>
            </div>
          ))}
        </div>

        {/* Expanded Detail: Prompts, Continuity & Edit Controls */}
        {expanded && (
          <div className="space-y-4 border-t border-white/[0.08] pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Generation Prompts & Continuity
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {isEditing ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setIsEditing(false);
                        setDraft(shot);
                      }}
                      disabled={isSaving}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#16161F] px-3 py-1.5 text-xs text-zinc-300 hover:text-white"
                    >
                      <X className="h-3.5 w-3.5" /> Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSave()}
                      disabled={isSaving}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#8B5CF6] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#7C3AED] disabled:opacity-50"
                    >
                      {isSaving ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Save className="h-3.5 w-3.5" />
                      )}
                      <span>Save Shot</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={handleOpenEdit}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#16161F] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-[#8B5CF6]/40"
                    >
                      <Edit3 className="h-3.5 w-3.5" /> Edit Shot
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleTriggerRegen()}
                      disabled={isRegenerating}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#16161F] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-[#8B5CF6]/40 disabled:opacity-50"
                    >
                      {isRegenerating ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <RefreshCw className="h-3.5 w-3.5" />
                      )}
                      <span>Regenerate Shot</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            {confirmRegen && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-200">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
                  <span>
                    This shot has manual edits. Regenerating will replace your
                    edits for Shot {shot.shotNumber}.
                  </span>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmRegen(false)}
                    className="rounded-lg border border-white/15 px-2.5 py-1 text-xs text-zinc-200"
                  >
                    Keep Edits
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleTriggerRegen()}
                    className="rounded-lg bg-amber-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-amber-500"
                  >
                    Confirm Regenerate
                  </button>
                </div>
              </div>
            )}

            {isEditing ? (
              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-4">
                  <div>
                    <label className="text-[11px] text-zinc-400">
                      Shot Type
                    </label>
                    <input
                      value={draft.shotType}
                      onChange={(e) =>
                        setDraft({ ...draft, shotType: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-white/10 bg-[#09090D] px-2.5 py-1.5 text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-zinc-400">
                      Camera Angle
                    </label>
                    <input
                      value={draft.cameraAngle}
                      onChange={(e) =>
                        setDraft({ ...draft, cameraAngle: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-white/10 bg-[#09090D] px-2.5 py-1.5 text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-zinc-400">
                      Camera Movement
                    </label>
                    <input
                      value={draft.cameraMovement}
                      onChange={(e) =>
                        setDraft({ ...draft, cameraMovement: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-white/10 bg-[#09090D] px-2.5 py-1.5 text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-zinc-400">
                      Lens Suggestion
                    </label>
                    <input
                      value={draft.lensSuggestion}
                      onChange={(e) =>
                        setDraft({ ...draft, lensSuggestion: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-white/10 bg-[#09090D] px-2.5 py-1.5 text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[11px] text-zinc-400">
                    Character Action
                  </label>
                  <textarea
                    rows={2}
                    value={draft.characterActions}
                    onChange={(e) =>
                      setDraft({ ...draft, characterActions: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-white/10 bg-[#09090D] p-2.5 text-white"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                  <div>
                    <label className="text-[11px] text-zinc-400">
                      Start Frame Description
                    </label>
                    <textarea
                      rows={3}
                      value={draft.startFrame.description}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          startFrame: {
                            ...draft.startFrame,
                            description: e.target.value,
                          },
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-white/10 bg-[#09090D] p-2.5 text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-zinc-400">
                      End Frame Description
                    </label>
                    <textarea
                      rows={3}
                      value={draft.endFrame.description}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          endFrame: {
                            ...draft.endFrame,
                            description: e.target.value,
                          },
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-white/10 bg-[#09090D] p-2.5 text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                  <div>
                    <label className="text-[11px] text-zinc-400">
                      Image Generation Prompt
                    </label>
                    <textarea
                      rows={4}
                      value={draft.imagePrompt}
                      onChange={(e) =>
                        setDraft({ ...draft, imagePrompt: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-white/10 bg-[#09090D] p-2.5 font-mono text-[11px] text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-zinc-400">
                      Video Generation Prompt
                    </label>
                    <textarea
                      rows={4}
                      value={draft.videoPrompt}
                      onChange={(e) =>
                        setDraft({ ...draft, videoPrompt: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-white/10 bg-[#09090D] p-2.5 font-mono text-[11px] text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[11px] text-zinc-400">
                    Continuity Notes (one per line)
                  </label>
                  <textarea
                    rows={2}
                    value={continuityText}
                    onChange={(e) => setContinuityText(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-white/10 bg-[#09090D] p-2.5 text-white"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                  {/* Image Prompt */}
                  <div className="rounded-xl border border-white/[0.07] bg-[#09090D]/80 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
                        <Sparkles
                          className="h-3.5 w-3.5 text-[#A78BFA]"
                          aria-hidden="true"
                        />
                        Image Generation Prompt
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopy(shot.imagePrompt, "image")}
                        className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#16161F] px-2.5 py-1 text-[11px] text-zinc-200 hover:border-[#8B5CF6]/40"
                      >
                        {copiedType === "image" ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-400" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                    <p className="mt-2 font-mono text-[11px] leading-relaxed text-zinc-300">
                      {shot.imagePrompt}
                    </p>
                  </div>

                  {/* Video Prompt */}
                  <div className="rounded-xl border border-white/[0.07] bg-[#09090D]/80 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
                        <Film
                          className="h-3.5 w-3.5 text-[#A78BFA]"
                          aria-hidden="true"
                        />
                        Video Generation Prompt
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopy(shot.videoPrompt, "video")}
                        className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#16161F] px-2.5 py-1 text-[11px] text-zinc-200 hover:border-[#8B5CF6]/40"
                      >
                        {copiedType === "video" ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-400" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                    <p className="mt-2 font-mono text-[11px] leading-relaxed text-zinc-300">
                      {shot.videoPrompt}
                    </p>
                  </div>
                </div>

                {shot.continuityNotes.length > 0 && (
                  <div className="rounded-xl border border-white/[0.06] bg-[#16161F]/50 p-3.5 text-xs">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                      Continuity Notes
                    </span>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[11px] text-zinc-300">
                      {shot.continuityNotes.map((note, idx) => (
                        <li key={idx}>{note}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}
