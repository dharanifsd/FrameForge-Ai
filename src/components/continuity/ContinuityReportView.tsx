"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  EyeOff,
  HelpCircle,
  Info,
  Maximize2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Wrench,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { ImageLightbox } from "@/components/ui/ImageLightbox";
import type {
  ContinuityCategoryKey,
  ContinuityCategoryStatus,
  ContinuityOverallStatus,
  ContinuityReportRecord,
  ContinuitySeverity,
} from "@/types/film";

const OVERALL_META: Record<
  ContinuityOverallStatus,
  {
    label: string;
    classes: string;
    icon: typeof ShieldCheck;
  }
> = {
  pass: {
    label: "PASS — Visually Consistent",
    classes: "border-emerald-500/35 bg-emerald-500/15 text-emerald-200",
    icon: ShieldCheck,
  },
  warning: {
    label: "WARNING — Review / Unassessable Details",
    classes: "border-amber-500/35 bg-amber-500/15 text-amber-200",
    icon: AlertTriangle,
  },
  fail: {
    label: "FAIL — Continuity Mismatches Detected",
    classes: "border-rose-500/35 bg-rose-500/15 text-rose-200",
    icon: ShieldAlert,
  },
};

const CATEGORY_STATUS_META: Record<
  ContinuityCategoryStatus,
  {
    label: string;
    classes: string;
    icon: typeof CheckCircle2;
  }
> = {
  consistent: {
    label: "Consistent",
    classes: "border-emerald-500/35 bg-emerald-500/15 text-emerald-300",
    icon: CheckCircle2,
  },
  not_assessable: {
    label: "Not Assessable",
    classes: "border-amber-500/35 bg-amber-500/15 text-amber-300",
    icon: HelpCircle,
  },
  mismatch: {
    label: "Mismatch",
    classes: "border-rose-500/35 bg-rose-500/15 text-rose-300",
    icon: XCircle,
  },
};

const SEVERITY_META: Record<ContinuitySeverity, string> = {
  low: "border-zinc-600/50 bg-zinc-800/70 text-zinc-300",
  medium: "border-amber-500/35 bg-amber-500/15 text-amber-300",
  high: "border-orange-500/40 bg-orange-500/15 text-orange-300",
  critical: "border-rose-500/45 bg-rose-500/20 text-rose-200",
};

const CATEGORY_LABELS: Record<ContinuityCategoryKey, string> = {
  character_appearance: "1. Character Appearance",
  clothing: "2. Clothing",
  accessories: "3. Accessories",
  environment: "4. Environment",
  lighting: "5. Lighting & Visual Style",
  shot_continuity: "6. Shot Continuity",
};

function getConfidenceExplanation(value: number | undefined): {
  tierLabel: string;
  percentText: string;
  tierClasses: string;
} {
  if (typeof value !== "number" || Number.isNaN(value)) {
    return {
      tierLabel: "Confidence unavailable",
      percentText: "N/A",
      tierClasses: "text-zinc-400",
    };
  }
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100);
  if (value >= 0.8) {
    return {
      tierLabel: "High confidence estimate",
      percentText: `${pct}%`,
      tierClasses: "text-emerald-300",
    };
  }
  if (value >= 0.5) {
    return {
      tierLabel: "Medium confidence estimate",
      percentText: `${pct}%`,
      tierClasses: "text-amber-300",
    };
  }
  return {
    tierLabel: "Low confidence estimate",
    percentText: `${pct}%`,
    tierClasses: "text-zinc-400",
  };
}

function SafeFrameImage({
  src,
  alt,
  className,
  fallbackText,
  onExpand,
}: {
  src?: string;
  alt: string;
  className: string;
  fallbackText: string;
  onExpand?: () => void;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex min-h-[180px] w-full flex-col items-center justify-center rounded-lg border border-dashed border-white/10 bg-[#111117] p-4 text-center text-xs text-zinc-500 ${className}`}
      >
        <EyeOff className="h-5 w-5" aria-hidden="true" />
        <span className="mt-2">{fallbackText}</span>
      </div>
    );
  }

  if (onExpand) {
    return (
      <div className="relative flex w-full items-center justify-center rounded-lg border border-white/[0.06] bg-[#111117] p-2">
        <button
          type="button"
          onClick={onExpand}
          aria-label={`Inspect full ${alt}`}
          className="flex w-full cursor-zoom-in items-center justify-center rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6]"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src}
            alt={alt}
            onError={() => setFailed(true)}
            className={className}
          />
        </button>
        <button
          type="button"
          onClick={onExpand}
          aria-label={`Expand ${alt}`}
          className="absolute right-1.5 top-1.5 inline-flex items-center gap-1 rounded-md border border-white/15 bg-[#09090D]/85 px-1.5 py-0.5 text-[10px] font-medium text-zinc-200 hover:border-[#8B5CF6]/50 hover:text-white"
        >
          <Maximize2 className="h-2.5 w-2.5 text-[#A78BFA]" aria-hidden="true" />
          <span>Expand</span>
        </button>
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

async function copyTextSafely(text: string): Promise<boolean> {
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
    return true;
  } catch {
    return false;
  }
}

export function ContinuityReportView({
  report,
}: {
  report: ContinuityReportRecord;
}) {
  const { analysis } = report;
  const overall = OVERALL_META[analysis.overall_status];
  const OverallIcon = overall.icon;

  const [expandedCategories, setExpandedCategories] = useState<
    Set<ContinuityCategoryKey>
  >(
    () =>
      new Set<ContinuityCategoryKey>([
        "character_appearance",
        "clothing",
        "accessories",
        "environment",
        "lighting",
        "shot_continuity",
      ])
  );
  const [copiedKey, setCopiedKey] = useState<
    "correction" | "prompt" | "report" | null
  >(null);
  const [lightboxImage, setLightboxImage] = useState<{
    src: string;
    alt: string;
    title: string;
  } | null>(null);

  const toggleCategory = (key: ContinuityCategoryKey) => {
    setExpandedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleCopy = async (
    key: "correction" | "prompt" | "report",
    text: string
  ) => {
    const ok = await copyTextSafely(text);
    if (ok) {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    }
  };

  const severityCounts = {
    critical: analysis.issues.filter((i) => i.severity === "critical").length,
    high: analysis.issues.filter((i) => i.severity === "high").length,
    medium: analysis.issues.filter((i) => i.severity === "medium").length,
    low: analysis.issues.filter((i) => i.severity === "low").length,
  };

  const correctionOnlyText =
    analysis.correction_only_prompt?.trim() ||
    (analysis.recommendations.length > 0
      ? analysis.recommendations
          .map((r, idx) => `${idx + 1}. ${r.title}: ${r.correction_instruction}`)
          .join(" ")
      : "No visual corrections required. Preserve all canonical character attributes, wardrobe, accessories, environment, lighting, and camera composition.");

  const sceneLabel = report.sceneNumber
    ? `Scene ${report.sceneNumber}`
    : report.sceneId;

  const fullReportText = JSON.stringify(
    {
      auditId: report.id,
      projectName: report.projectName ?? report.projectId,
      character: report.characterName,
      scene: report.sceneTitle,
      sceneNumber: report.sceneNumber,
      shotNumber: report.shotNumber,
      analyzedAt: report.createdAt,
      model: report.model,
      ...analysis,
    },
    null,
    2
  );

  return (
    <div className="space-y-5">
      {/* TOP SUMMARY */}
      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div
            className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold ${overall.classes}`}
          >
            <OverallIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{overall.label}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="muted" className="font-mono text-[11px]">
              {report.model}
            </Badge>
            <button
              type="button"
              onClick={() => void handleCopy("report", fullReportText)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#16161F] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-[#8B5CF6]/40"
            >
              {copiedKey === "report" ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Copied Report</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy Analysis Report</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Audit Identification Metadata */}
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-white/[0.06] bg-[#09090D]/70 px-3.5 py-2 text-[11px] text-zinc-400">
          <span>
            <strong className="text-zinc-300">Audit ID:</strong>{" "}
            <code className="font-mono text-zinc-200">
              {report.id.slice(0, 18)}
            </code>
          </span>
          {report.projectName && (
            <span>
              <strong className="text-zinc-300">Project:</strong>{" "}
              {report.projectName}
            </span>
          )}
          <span>
            <strong className="text-zinc-300">Scope:</strong>{" "}
            {report.characterName} · {sceneLabel} · Shot {report.shotNumber}
          </span>
          <span>
            <strong className="text-zinc-300">Timestamp:</strong>{" "}
            {new Date(report.createdAt).toLocaleString()}
          </span>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-zinc-200">
          {analysis.summary}
        </p>

        {/* Metrics Row */}
        <div className="mt-4 grid grid-cols-3 gap-3 text-xs">
          <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-3">
            <span className="text-[11px] font-medium text-emerald-300">
              Consistent Attributes
            </span>
            <p className="mt-1 font-mono text-xl font-semibold text-white">
              {analysis.metrics.consistent_count}
            </p>
          </div>
          <div className="rounded-xl border border-rose-500/25 bg-rose-500/10 p-3">
            <span className="text-[11px] font-medium text-rose-300">
              Detected Mismatches
            </span>
            <p className="mt-1 font-mono text-xl font-semibold text-white">
              {analysis.metrics.issue_count}
            </p>
          </div>
          <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-3">
            <span className="text-[11px] font-medium text-amber-300">
              Not Assessable
            </span>
            <p className="mt-1 font-mono text-xl font-semibold text-white">
              {analysis.metrics.not_assessable_count}
            </p>
          </div>
        </div>

        {/* Severity Breakdown */}
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-3 text-[11px]">
          <span className="font-medium text-zinc-400">Severity Breakdown:</span>
          {(["critical", "high", "medium", "low"] as const).map((sev) => (
            <span
              key={sev}
              className={`rounded-full border px-2.5 py-0.5 font-medium capitalize ${SEVERITY_META[sev]}`}
            >
              {sev}: {severityCounts[sev]}
            </span>
          ))}
        </div>
      </Card>

      {/* VISUAL COMPARISON: LEFT CANONICAL REFERENCE vs RIGHT GENERATED FRAME */}
      <Card className="p-5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
          Visual Comparison
        </h3>
        <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-2 rounded-xl border border-white/[0.08] bg-[#09090D] p-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-zinc-200">
                Canonical Reference ({report.characterName})
              </span>
              <Badge variant="violet">Reference</Badge>
            </div>
            <SafeFrameImage
              src={report.canonicalReferenceImageUrl}
              alt={`Canonical reference for ${report.characterName}`}
              className="block h-auto max-h-[420px] w-auto max-w-full rounded object-contain object-center"
              onExpand={
                report.canonicalReferenceImageUrl
                  ? () =>
                      setLightboxImage({
                        src: report.canonicalReferenceImageUrl!,
                        alt: `Canonical reference for ${report.characterName}`,
                        title: `Canonical Reference (${report.characterName})`,
                      })
                  : undefined
              }
              fallbackText={
                report.canonicalReferenceImageUrl
                  ? "Original canonical reference file is unavailable"
                  : "No canonical image attached; evaluated against text profile"
              }
            />

            {report.environmentReferenceImageUrl && (
              <div className="mt-2 flex items-center gap-2.5 rounded-lg border border-white/[0.06] bg-[#111117] p-2">
                <SafeFrameImage
                  src={report.environmentReferenceImageUrl}
                  alt="Environment reference"
                  className="h-12 w-16 shrink-0 rounded bg-[#09090D] p-0.5 object-contain"
                  fallbackText="Env unavailable"
                />
                <span className="text-[11px] text-zinc-400">
                  Environment reference included ({report.sceneTitle})
                </span>
              </div>
            )}
          </div>

          <div className="space-y-2 rounded-xl border border-white/[0.08] bg-[#09090D] p-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-zinc-200">
                Generated Frame ({sceneLabel} · Shot {report.shotNumber})
              </span>
              <Badge variant="muted">Audited Frame</Badge>
            </div>
            <SafeFrameImage
              src={report.generatedFrameImageUrl}
              alt={`Generated frame for Shot ${report.shotNumber}`}
              className="block h-auto max-h-[420px] w-auto max-w-full rounded object-contain object-center"
              onExpand={() =>
                setLightboxImage({
                  src: report.generatedFrameImageUrl,
                  alt: `Generated frame for Shot ${report.shotNumber}`,
                  title: `Generated Frame (${sceneLabel} · Shot ${report.shotNumber})`,
                })
              }
              fallbackText="Original generated frame file is unavailable"
            />
          </div>
        </div>
      </Card>

      {/* DISCREPANCY REPORT & RECOMMENDATIONS */}
      {analysis.issues.length > 0 && (
        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Wrench className="h-4 w-4 text-[#A78BFA]" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-white">
                Detected Discrepancies & Evidence
              </h3>
            </div>
            <span className="text-[11px] text-zinc-500">
              AI confidence estimates are uncalibrated model assessments, not
              statistical probabilities.
            </span>
          </div>

          <div className="mt-3 space-y-3">
            {analysis.issues.map((issue) => {
              const rec = analysis.recommendations.find(
                (r) => r.issue_id === issue.id
              );
              const conf = getConfidenceExplanation(issue.confidence);

              return (
                <div
                  key={issue.id}
                  className="rounded-xl border border-rose-500/25 bg-[#09090D]/80 p-4 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase ${SEVERITY_META[issue.severity]}`}
                      >
                        {issue.severity}
                      </span>
                      <span className="font-semibold text-white">
                        {issue.category.replace("_", " ")} · {issue.attribute}
                      </span>
                    </div>
                    <span className={`text-[11px] font-medium ${conf.tierClasses}`}>
                      {conf.tierLabel} ({conf.percentText} AI estimate)
                    </span>
                  </div>

                  <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div className="rounded-lg border border-white/[0.06] bg-[#111117] p-2.5">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                        Canonical Reference
                      </span>
                      <p className="mt-1 text-zinc-200">
                        {issue.reference_value}
                      </p>
                    </div>
                    <div className="rounded-lg border border-white/[0.06] bg-[#111117] p-2.5">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                        Observed in Generated Frame
                      </span>
                      <p className="mt-1 text-rose-200">
                        {issue.observed_value}
                      </p>
                    </div>
                  </div>

                  <p className="mt-2.5 text-zinc-300">
                    <span className="font-medium text-zinc-400">
                      Supporting Visual Evidence:
                    </span>{" "}
                    {issue.evidence}
                  </p>

                  {rec && (
                    <div className="mt-3 rounded-lg border border-[#8B5CF6]/30 bg-[#8B5CF6]/10 p-3">
                      <p className="font-semibold text-violet-200">
                        Correction: {rec.title}
                      </p>
                      <p className="mt-1 text-zinc-300">{rec.description}</p>
                      <p className="mt-1.5 font-mono text-[11px] text-violet-100">
                        {rec.correction_instruction}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* AI CORRECTION PROMPT ENGINE (TWO OUTPUTS: CORRECTION-ONLY + COMPLETE PROMPT) */}
      <Card className="space-y-4 p-5">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[#A78BFA]" aria-hidden="true" />
          <div>
            <h3 className="text-sm font-semibold text-white">
              AI Correction Prompts
            </h3>
            <p className="text-xs text-zinc-400">
              Surgical edits and full prompt ready for manual external
              regeneration (never auto-regenerates images).
            </p>
          </div>
        </div>

        {/* Output A: Correction-Only Prompt */}
        <div className="space-y-2 rounded-xl border border-white/[0.08] bg-[#09090D]/80 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-semibold text-violet-200">
                A. Correction-Only Prompt
              </span>
              <p className="text-[11px] text-zinc-400">
                Targets only mismatched attributes while explicitly preserving
                consistent character, wardrobe, accessories, and framing.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleCopy("correction", correctionOnlyText)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#16161F] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-[#8B5CF6]/40"
            >
              {copiedKey === "correction" ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Copied Correction</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy Correction-Only Prompt</span>
                </>
              )}
            </button>
          </div>
          <p className="rounded-lg border border-white/[0.06] bg-[#111117] p-3 font-mono text-xs leading-relaxed text-zinc-200">
            {correctionOnlyText}
          </p>
        </div>

        {/* Output B: Complete Corrected Image Prompt */}
        <div className="space-y-2 rounded-xl border border-[#8B5CF6]/25 bg-[#09090D]/80 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-semibold text-white">
                B. Complete Corrected Image Prompt
              </span>
              <p className="text-[11px] text-zinc-400">
                Full prompt retaining storyboard action, camera composition,
                environment, lighting, and corrected character attributes.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                void handleCopy("prompt", analysis.corrected_image_prompt)
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#8B5CF6] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#7C3AED]"
            >
              {copiedKey === "prompt" ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  <span>Copied Full Prompt</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy Full Image Prompt</span>
                </>
              )}
            </button>
          </div>
          <p className="rounded-lg border border-[#8B5CF6]/20 bg-[#111117] p-3 font-mono text-xs leading-relaxed text-zinc-200">
            {analysis.corrected_image_prompt}
          </p>
        </div>
      </Card>

      {/* EXPANDABLE CATEGORY & ATTRIBUTE-LEVEL REPORT (6 SECTIONS) */}
      <Card className="p-5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
          Attribute-Level Continuity Report
        </h3>
        <p className="mt-1 text-[11px] text-zinc-500">
          Visual consistency assessment (not biometric identity verification).
          Confidence tiers are uncalibrated AI model estimates paired with
          visible evidence.
        </p>

        <div className="mt-4 space-y-2.5">
          {(Object.keys(CATEGORY_LABELS) as ContinuityCategoryKey[]).map(
            (key) => {
              const cat = analysis.categories[key];
              const meta = CATEGORY_STATUS_META[cat.status];
              const CatIcon = meta.icon;
              const isExpanded = expandedCategories.has(key);

              return (
                <div
                  key={key}
                  className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#09090D]/70"
                >
                  <button
                    type="button"
                    onClick={() => toggleCategory(key)}
                    aria-expanded={isExpanded}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-white/[0.03]"
                  >
                    <span className="text-xs font-semibold text-white">
                      {CATEGORY_LABELS[key]}
                    </span>

                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${meta.classes}`}
                      >
                        <CatIcon className="h-3 w-3" aria-hidden="true" />
                        <span>{meta.label}</span>
                      </span>
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4 text-zinc-400" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-zinc-400" />
                      )}
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="space-y-2.5 border-t border-white/[0.06] p-4 text-xs">
                      {cat.observations.map((obs, idx) => {
                        const obsMeta = CATEGORY_STATUS_META[obs.status];
                        const ObsIcon = obsMeta.icon;
                        const conf = getConfidenceExplanation(
                          obs.confidence_estimate
                        );
                        return (
                          <div
                            key={`${obs.attribute}-${idx}`}
                            className="rounded-lg border border-white/[0.06] bg-[#111117] p-3"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-semibold text-white">
                                  {obs.attribute}
                                </span>
                                {obs.severity && (
                                  <span
                                    className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${SEVERITY_META[obs.severity]}`}
                                  >
                                    {obs.severity}
                                  </span>
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  className={`text-[11px] ${conf.tierClasses}`}
                                  title="Uncalibrated AI model confidence estimate"
                                >
                                  {conf.tierLabel} ({conf.percentText} AI
                                  estimate)
                                </span>
                                <span
                                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${obsMeta.classes}`}
                                >
                                  <ObsIcon className="h-3 w-3" />
                                  <span>{obsMeta.label}</span>
                                </span>
                              </div>
                            </div>

                            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                              <div>
                                <span className="text-[10px] uppercase tracking-wider text-zinc-500">
                                  Reference
                                </span>
                                <p className="mt-0.5 text-zinc-300">
                                  {obs.reference_value}
                                </p>
                              </div>
                              <div>
                                <span className="text-[10px] uppercase tracking-wider text-zinc-500">
                                  Observed
                                </span>
                                <p className="mt-0.5 text-zinc-300">
                                  {obs.observed_value}
                                </p>
                              </div>
                            </div>

                            <p className="mt-2 text-zinc-300">
                              {obs.explanation}
                            </p>
                            <p className="mt-1 text-[11px] text-zinc-400">
                              <span className="font-medium text-zinc-500">
                                Visual Evidence:
                              </span>{" "}
                              {obs.evidence}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            }
          )}
        </div>
      </Card>

      {/* NOT ASSESSABLE & LIMITATIONS */}
      {(analysis.not_assessable.length > 0 ||
        analysis.analysis_limitations.length > 0) && (
        <Card className="p-5 text-xs">
          <div className="flex items-center gap-2 text-zinc-300">
            <Info className="h-4 w-4 text-amber-400" aria-hidden="true" />
            <h3 className="font-semibold text-white">
              Unassessable Details & Analysis Limitations
            </h3>
          </div>

          {analysis.not_assessable.length > 0 && (
            <div className="mt-3">
              <p className="text-[11px] font-medium uppercase tracking-wider text-amber-300">
                Not Assessable (Occluded / Out of Frame)
              </p>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-zinc-300">
                {analysis.not_assessable.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
          )}

          {analysis.analysis_limitations.length > 0 && (
            <div className="mt-3">
              <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                Analysis Limitations
              </p>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-zinc-400">
                {analysis.analysis_limitations.map((lim, i) => (
                  <li key={i}>{lim}</li>
                ))}
              </ul>
            </div>
          )}
        </Card>
      )}

      <ImageLightbox
        isOpen={Boolean(lightboxImage)}
        src={lightboxImage?.src ?? null}
        alt={lightboxImage?.alt ?? "Audit frame preview"}
        title={lightboxImage?.title}
        subtitle="Uncropped original image"
        onClose={() => setLightboxImage(null)}
      />
    </div>
  );
}
