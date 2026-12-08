"use client";

import {
  AlertCircle,
  FileText,
  Loader2,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { Card } from "@/components/ui/Card";
import { SCREENPLAY_MAX_LENGTH, SCREENPLAY_MIN_LENGTH } from "@/lib/schemas";
import type { AnalyzeErrorResponse } from "@/types/film";

interface ScreenplayEditorProps {
  value: string;
  onChange: (value: string) => void;
  onAnalyze: () => void;
  onLoadSample: () => void;
  onClear: () => void;
  isLoading: boolean;
  error: {
    message: string;
    code?: AnalyzeErrorResponse["code"];
    details?: string;
  } | null;
}

const PLACEHOLDER_SCREENPLAY = `INT. OBSERVATORY DOME - NIGHT

Rain taps against the curved glass ceiling.

DR. ELENA VANCE (40s), wearing a slate wool coat and brass-rimmed glasses, adjusts a vintage telescope while checking a pocket notebook.

ELENA
(quietly)
Two minutes off orbit.

She flips open a silver stopwatch as the dome's shutter grinds open.`;

export function ScreenplayEditor({
  value,
  onChange,
  onAnalyze,
  onLoadSample,
  onClear,
  isLoading,
  error,
}: ScreenplayEditorProps) {
  const characterCount = value.length;
  const trimmedLength = value.trim().length;
  const isOverLimit = characterCount > SCREENPLAY_MAX_LENGTH;
  const isConfigError =
    error?.code === "MISSING_API_KEY" || error?.code === "MISSING_MODEL";

  return (
    <Card className="flex flex-col overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] px-5 py-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#16161F] text-[#A78BFA]">
            <FileText className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white">
              Screenplay Input
            </h2>
            <p className="text-xs text-zinc-400">
              Paste your scene or short script in standard screenplay format
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onLoadSample}
            disabled={isLoading}
            className="rounded-lg border border-white/10 bg-[#16161F] px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:border-[#8B5CF6]/40 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            Load Sample
          </button>
          {value.length > 0 && (
            <button
              type="button"
              onClick={onClear}
              disabled={isLoading}
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-transparent px-2.5 py-1.5 text-xs font-medium text-zinc-400 transition-colors hover:border-white/20 hover:text-zinc-200 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Clear
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <label htmlFor="screenplay-input" className="sr-only">
          Screenplay Text
        </label>
        <textarea
          id="screenplay-input"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={PLACEHOLDER_SCREENPLAY}
          disabled={isLoading}
          spellCheck={false}
          className="min-h-[420px] w-full flex-1 resize-y rounded-xl border border-white/[0.08] bg-[#09090D] p-4 font-mono text-[13px] leading-relaxed text-zinc-100 placeholder:text-zinc-600 focus:border-[#8B5CF6]/70 focus:outline-none focus:ring-2 focus:ring-[#8B5CF6]/20 disabled:cursor-not-allowed disabled:opacity-70"
        />

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-3 text-zinc-400">
            <span
              className={
                isOverLimit ? "font-medium text-rose-400" : "text-zinc-400"
              }
            >
              {characterCount.toLocaleString()} /{" "}
              {SCREENPLAY_MAX_LENGTH.toLocaleString()} characters
            </span>
            {trimmedLength > 0 && trimmedLength < SCREENPLAY_MIN_LENGTH && (
              <span className="text-amber-400">
                Minimum {SCREENPLAY_MIN_LENGTH} characters required
              </span>
            )}
          </div>
          <span className="text-zinc-500">
            Supports pasted script text (sluglines, action, dialogue)
          </span>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-200"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-rose-400"
                aria-hidden="true"
              />
              <div className="space-y-1.5">
                <p className="font-medium text-rose-100">{error.message}</p>
                {error.details && (
                  <p className="font-mono text-[11px] text-rose-300/90">
                    {error.details}
                  </p>
                )}
                {isConfigError && (
                  <p className="text-[11px] leading-relaxed text-rose-200/80">
                    Add <code className="font-mono text-rose-100">GEMINI_API_KEY</code>{" "}
                    and <code className="font-mono text-rose-100">GEMINI_MODEL</code>{" "}
                    to <code className="font-mono text-rose-100">.env.local</code> in
                    the project root, then restart the Next.js server.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        <div className="mt-5 flex items-center justify-between gap-3 border-t border-white/[0.06] pt-4">
          <p className="text-xs text-zinc-500">
            Analysis runs server-side via Gemini structured output.
          </p>
          <button
            type="button"
            onClick={onAnalyze}
            disabled={isLoading || isOverLimit}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#8B5CF6] px-5 py-2.5 text-sm font-medium text-white shadow-sm shadow-[#8B5CF6]/25 transition-all hover:bg-[#7C3AED] focus:outline-none focus:ring-2 focus:ring-[#8B5CF6]/50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Analyzing Screenplay...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>Analyze with AI</span>
              </>
            )}
          </button>
        </div>
      </div>
    </Card>
  );
}
