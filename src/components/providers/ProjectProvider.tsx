"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { DEFAULT_VISUAL_STYLE } from "@/lib/schemas";
import type {
  AnalyzeSuccessResponse,
  CharacterProfile,
  ContinuityReportRecord,
  EnvironmentProfile,
  ProjectState,
  ProjectVisualStyle,
  StorageStatusInfo,
  StoryboardScene,
} from "@/types/film";

const LOCAL_STORAGE_KEY = "frameforge_project_state_v2";

const INITIAL_PROJECT: ProjectState = {
  id: "default-studio-project",
  screenplay: "",
  analysis: null,
  stats: null,
  model: null,
  characters: [],
  visualStyle: { ...DEFAULT_VISUAL_STYLE },
  environments: [],
  storyboards: {},
  continuityReports: [],
  updatedAt: "",
};

interface ProjectContextValue {
  project: ProjectState;
  storageInfo: StorageStatusInfo | null;
  isHydrating: boolean;
  setScreenplayText: (screenplay: string) => void;
  applyAnalysisResult: (
    screenplay: string,
    payload: AnalyzeSuccessResponse
  ) => void;
  updateCharacterInProject: (character: CharacterProfile) => void;
  updateVisualStyleInProject: (visualStyle: ProjectVisualStyle) => void;
  updateEnvironmentInProject: (environment: EnvironmentProfile) => void;
  upsertStoryboardInProject: (storyboard: StoryboardScene) => void;
  prependContinuityReportInProject: (report: ContinuityReportRecord) => void;
  refreshProject: () => Promise<void>;
}

const ProjectContext = createContext<ProjectContextValue | null>(null);

function normalizeProjectDefaults(raw: ProjectState): ProjectState {
  return {
    ...INITIAL_PROJECT,
    ...raw,
    visualStyle: raw.visualStyle ?? { ...DEFAULT_VISUAL_STYLE },
    environments: Array.isArray(raw.environments) ? raw.environments : [],
    storyboards: raw.storyboards ?? {},
    continuityReports: Array.isArray(raw.continuityReports)
      ? raw.continuityReports
      : [],
  };
}

function saveLocalMirror(project: ProjectState): void {
  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(project));
  } catch {
    // Ignore quota or private-mode localStorage errors
  }
}

function readLocalMirror(): ProjectState | null {
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return null;
    return normalizeProjectDefaults(JSON.parse(raw) as ProjectState);
  } catch {
    return null;
  }
}

export function ProjectProvider({ children }: { children: ReactNode }) {
  const [project, setProject] = useState<ProjectState>(INITIAL_PROJECT);
  const [storageInfo, setStorageInfo] = useState<StorageStatusInfo | null>(
    null
  );
  const [isHydrating, setIsHydrating] = useState(true);

  const refreshProject = useCallback(async () => {
    try {
      const response = await fetch("/api/project", { cache: "no-store" });
      if (!response.ok) return;
      const data = (await response.json()) as {
        project: ProjectState;
        storage: StorageStatusInfo;
      };

      setStorageInfo(data.storage);
      const serverProject = normalizeProjectDefaults(data.project);

      if (!serverProject.analysis && serverProject.characters.length === 0) {
        const local = readLocalMirror();
        if (local && (local.analysis || local.screenplay)) {
          setProject(local);
          await fetch("/api/project", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(local),
          }).catch(() => {});
          return;
        }
      }

      setProject(serverProject);
      saveLocalMirror(serverProject);
    } catch {
      const local = readLocalMirror();
      if (local) {
        setProject(local);
      }
    } finally {
      setIsHydrating(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function hydrate() {
      try {
        const response = await fetch("/api/project", { cache: "no-store" });
        if (!response.ok || cancelled) return;
        const data = (await response.json()) as {
          project: ProjectState;
          storage: StorageStatusInfo;
        };

        if (cancelled) return;
        setStorageInfo(data.storage);
        const serverProject = normalizeProjectDefaults(data.project);

        if (!serverProject.analysis && serverProject.characters.length === 0) {
          const local = readLocalMirror();
          if (local && (local.analysis || local.screenplay)) {
            setProject(local);
            await fetch("/api/project", {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(local),
            }).catch(() => {});
            return;
          }
        }

        setProject(serverProject);
        saveLocalMirror(serverProject);
      } catch {
        if (cancelled) return;
        const local = readLocalMirror();
        if (local) {
          setProject(local);
        }
      } finally {
        if (!cancelled) {
          setIsHydrating(false);
        }
      }
    }

    void hydrate();

    return () => {
      cancelled = true;
    };
  }, []);

  const setScreenplayText = useCallback((screenplay: string) => {
    setProject((prev) => {
      const next = { ...prev, screenplay };
      saveLocalMirror(next);
      return next;
    });
  }, []);

  const applyAnalysisResult = useCallback(
    (screenplay: string, payload: AnalyzeSuccessResponse) => {
      setProject((prev) => {
        const next: ProjectState = {
          ...prev,
          screenplay,
          analysis: payload.analysis,
          stats: payload.stats,
          model: payload.model,
          characters: payload.characters,
          environments: payload.environments ?? prev.environments,
          storyboards: payload.storyboards ?? prev.storyboards,
          updatedAt: new Date().toISOString(),
        };
        saveLocalMirror(next);
        return next;
      });
    },
    []
  );

  const updateCharacterInProject = useCallback(
    (updated: CharacterProfile) => {
      setProject((prev) => {
        const exists = prev.characters.some((c) => c.id === updated.id);
        const nextCharacters = exists
          ? prev.characters.map((c) => (c.id === updated.id ? updated : c))
          : [...prev.characters, updated];

        const next: ProjectState = {
          ...prev,
          characters: nextCharacters,
          updatedAt: new Date().toISOString(),
        };
        saveLocalMirror(next);
        return next;
      });
    },
    []
  );

  const updateVisualStyleInProject = useCallback(
    (visualStyle: ProjectVisualStyle) => {
      setProject((prev) => {
        const next: ProjectState = {
          ...prev,
          visualStyle,
          updatedAt: new Date().toISOString(),
        };
        saveLocalMirror(next);
        return next;
      });
    },
    []
  );

  const updateEnvironmentInProject = useCallback(
    (environment: EnvironmentProfile) => {
      setProject((prev) => {
        const exists = prev.environments.some((e) => e.id === environment.id);
        const nextEnvironments = exists
          ? prev.environments.map((e) =>
              e.id === environment.id ? environment : e
            )
          : [...prev.environments, environment];

        const next: ProjectState = {
          ...prev,
          environments: nextEnvironments,
          updatedAt: new Date().toISOString(),
        };
        saveLocalMirror(next);
        return next;
      });
    },
    []
  );

  const upsertStoryboardInProject = useCallback(
    (storyboard: StoryboardScene) => {
      setProject((prev) => {
        const next: ProjectState = {
          ...prev,
          storyboards: {
            ...prev.storyboards,
            [storyboard.sceneId]: storyboard,
          },
          updatedAt: new Date().toISOString(),
        };
        saveLocalMirror(next);
        return next;
      });
    },
    []
  );

  const prependContinuityReportInProject = useCallback(
    (report: ContinuityReportRecord) => {
      setProject((prev) => {
        const next: ProjectState = {
          ...prev,
          continuityReports: [report, ...(prev.continuityReports ?? [])],
          updatedAt: new Date().toISOString(),
        };
        saveLocalMirror(next);
        return next;
      });
    },
    []
  );

  return (
    <ProjectContext.Provider
      value={{
        project,
        storageInfo,
        isHydrating,
        setScreenplayText,
        applyAnalysisResult,
        updateCharacterInProject,
        updateVisualStyleInProject,
        updateEnvironmentInProject,
        upsertStoryboardInProject,
        prependContinuityReportInProject,
        refreshProject,
      }}
    >
      {children}
    </ProjectContext.Provider>
  );
}

export function useProject(): ProjectContextValue {
  const ctx = useContext(ProjectContext);
  if (!ctx) {
    throw new Error("useProject must be used within a ProjectProvider");
  }
  return ctx;
}
