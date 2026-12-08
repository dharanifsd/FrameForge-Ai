"use client";

import { useState } from "react";
import { useProject } from "@/components/providers/ProjectProvider";
import { ScreenplayEditor } from "@/components/screenplay/ScreenplayEditor";
import { ProductionIntelligence } from "@/components/storyboard/ProductionIntelligence";
import { SAMPLE_SCREENPLAY } from "@/lib/sample-screenplay";
import { analyzeRequestSchema } from "@/lib/schemas";
import type {
  AnalyzeErrorResponse,
  AnalyzeSuccessResponse,
} from "@/types/film";

interface WorkspaceError {
  message: string;
  code?: AnalyzeErrorResponse["code"];
  details?: string;
}

export function Workspace() {
  const { project, setScreenplayText, applyAnalysisResult } = useProject();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<WorkspaceError | null>(null);
  const [analysisRunId, setAnalysisRunId] = useState(0);

  const screenplay = project.screenplay;

  const handleChange = (nextValue: string) => {
    setScreenplayText(nextValue);
    if (error) {
      setError(null);
    }
  };

  const handleLoadSample = () => {
    setScreenplayText(SAMPLE_SCREENPLAY);
    setError(null);
  };

  const handleClear = () => {
    setScreenplayText("");
    setError(null);
  };

  const handleAnalyze = async () => {
    const validation = analyzeRequestSchema.safeParse({ screenplay });
    if (!validation.success) {
      const firstIssue = validation.error.issues[0];
      setError({
        message: firstIssue?.message ?? "Please enter valid screenplay text.",
        code: "VALIDATION_ERROR",
      });
      return;
    }

    setError(null);
    setIsLoading(true);

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ screenplay: validation.data.screenplay }),
      });

      const payload = (await response.json()) as
        | AnalyzeSuccessResponse
        | AnalyzeErrorResponse;

      if (!response.ok) {
        const errPayload = payload as AnalyzeErrorResponse;
        setError({
          message:
            errPayload.error || "Failed to analyze screenplay. Please try again.",
          code: errPayload.code,
          details: errPayload.details,
        });
        return;
      }

      applyAnalysisResult(
        validation.data.screenplay,
        payload as AnalyzeSuccessResponse
      );
      setAnalysisRunId((prev) => prev + 1);
    } catch {
      setError({
        message:
          "Unable to reach the analysis endpoint. Check that the server is running and try again.",
        code: "AI_SERVICE_ERROR",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <section
      aria-label="Screenplay analysis workspace"
      className="mt-8 grid grid-cols-1 items-start gap-6 lg:grid-cols-12"
    >
      <div className="lg:col-span-5">
        <ScreenplayEditor
          value={screenplay}
          onChange={handleChange}
          onAnalyze={handleAnalyze}
          onLoadSample={handleLoadSample}
          onClear={handleClear}
          isLoading={isLoading}
          error={error}
        />
      </div>

      <div className="lg:col-span-7">
        <ProductionIntelligence
          key={analysisRunId}
          analysis={project.analysis}
          stats={project.stats}
          model={project.model}
          canonicalCharacters={project.characters}
          isLoading={isLoading}
        />
      </div>
    </section>
  );
}
