import { isNotSpecifiedValue } from "@/lib/characters";
import type {
  CharacterProfile,
  EnvironmentProfile,
  ProjectState,
  SceneBreakdown,
  ScreenplayAnalysis,
  StoryboardShot,
} from "@/types/film";

export function makeSceneId(sceneNumber: number): string {
  return `scene-${sceneNumber}`;
}

export function parseInteriorExterior(
  locationRaw: string
): EnvironmentProfile["interiorOrExterior"] {
  const upper = locationRaw.trim().toUpperCase();
  if (upper.startsWith("INT/EXT") || upper.startsWith("INT./EXT")) {
    return "INT/EXT";
  }
  if (upper.startsWith("INT.") || upper.startsWith("INT ")) {
    return "INT";
  }
  if (upper.startsWith("EXT.") || upper.startsWith("EXT ")) {
    return "EXT";
  }
  return "Not specified";
}

export function normalizeLocationKey(locationRaw: string): string {
  const intExt = parseInteriorExterior(locationRaw);
  const baseName = locationRaw
    .trim()
    .replace(/^(?:INT\.?\/EXT\.?|INT\/EXT\.?|INT\.?|EXT\.?)\s*/i, "")
    .replace(/\s+/g, " ")
    .toLowerCase();
  const prefix = intExt === "Not specified" ? "loc" : intExt.toLowerCase();
  return `${prefix}::${baseName}`;
}

export function slugifyEnvironmentId(locationRaw: string): string {
  const normalized = normalizeLocationKey(locationRaw)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `env-${normalized || "location"}`;
}

export function buildEnvironmentsFromScreenplay(
  analysis: ScreenplayAnalysis,
  existingEnvironments: EnvironmentProfile[] = []
): EnvironmentProfile[] {
  const now = new Date().toISOString();
  const existingByKey = new Map(
    existingEnvironments.map((env) => [
      normalizeLocationKey(env.locationName),
      env,
    ])
  );
  const byKey = new Map<string, EnvironmentProfile>();

  for (const scene of analysis.scenes) {
    const key = normalizeLocationKey(scene.location);
    if (byKey.has(key)) continue;

    const existing = existingByKey.get(key);
    if (existing) {
      byKey.set(key, {
        ...existing,
        timeOfDay:
          existing.timeOfDay !== "Not specified"
            ? existing.timeOfDay
            : scene.time || "Not specified",
        updatedAt: now,
      });
      continue;
    }

    const intExt = parseInteriorExterior(scene.location);
    const cleanName = scene.location.trim();

    byKey.set(key, {
      id: slugifyEnvironmentId(cleanName),
      locationName: cleanName,
      interiorOrExterior: intExt,
      timeOfDay: scene.time || "Not specified",
      architecturalCharacteristics: "Not specified in screenplay",
      backgroundElements: "Not specified in screenplay",
      lighting: isNotSpecifiedValue(scene.time)
        ? "Not specified"
        : `Motivated ${scene.time.toLowerCase()} illumination`,
      colorPalette: "Not specified",
      importantProps: [],
      updatedAt: now,
    });
  }

  return Array.from(byKey.values());
}

export function findEnvironmentForScene(
  scene: SceneBreakdown,
  environments: EnvironmentProfile[]
): EnvironmentProfile {
  const targetKey = normalizeLocationKey(scene.location);
  const found = environments.find(
    (env) => normalizeLocationKey(env.locationName) === targetKey
  );
  if (found) {
    const sceneTime = scene.time?.trim();
    if (
      sceneTime &&
      !isNotSpecifiedValue(sceneTime) &&
      found.timeOfDay.trim().toLowerCase() !== sceneTime.toLowerCase()
    ) {
      return {
        ...found,
        timeOfDay: sceneTime,
        lighting: found.lighting.startsWith("Motivated ")
          ? `Motivated ${sceneTime.toLowerCase()} illumination`
          : found.lighting,
      };
    }
    return found;
  }

  return {
    id: slugifyEnvironmentId(scene.location),
    locationName: scene.location,
    interiorOrExterior: parseInteriorExterior(scene.location),
    timeOfDay: scene.time || "Not specified",
    architecturalCharacteristics: "Not specified in screenplay",
    backgroundElements: "Not specified in screenplay",
    lighting: isNotSpecifiedValue(scene.time)
      ? "Not specified"
      : `Motivated ${scene.time.toLowerCase()} illumination`,
    colorPalette: "Not specified",
    importantProps: [],
    updatedAt: new Date().toISOString(),
  };
}

export function formatSceneHeading(scene: SceneBreakdown): string {
  const loc = scene.location.trim();
  const time = scene.time.trim();
  if (!time || isNotSpecifiedValue(time)) {
    return loc;
  }
  if (loc.toUpperCase().includes(time.toUpperCase())) {
    return loc;
  }
  return `${loc} - ${time.toUpperCase()}`;
}

export function extractSceneScriptExcerpt(
  fullScreenplay: string,
  sceneNumber: number,
  totalScenes: number
): string {
  const lines = fullScreenplay.split(/\r?\n/);
  const headingIndices: number[] = [];
  const slugPattern = /^(?:\d+\.\s*)?(?:INT\.?\/EXT\.?|INT\.|EXT\.)\s+/i;

  lines.forEach((line, idx) => {
    if (slugPattern.test(line.trim())) {
      headingIndices.push(idx);
    }
  });

  if (headingIndices.length >= sceneNumber && headingIndices.length > 0) {
    const startIdx = headingIndices[sceneNumber - 1];
    const endIdx =
      sceneNumber < headingIndices.length
        ? headingIndices[sceneNumber]
        : lines.length;
    return lines.slice(startIdx, endIdx).join("\n").trim();
  }

  if (totalScenes === 1) {
    return fullScreenplay.trim();
  }

  return fullScreenplay.trim().slice(0, 6000);
}

export function getSceneCharacters(
  scene: SceneBreakdown,
  allCharacters: CharacterProfile[]
): CharacterProfile[] {
  const sceneText = [
    scene.summary,
    ...scene.shots.flatMap((s) => [s.action, s.start_frame, s.end_frame]),
  ]
    .join(" ")
    .toLowerCase();

  return allCharacters.filter((char) => {
    if (char.screenplayIdentity.scenes.includes(scene.scene_number)) {
      return true;
    }
    const fullName = char.name.trim().toLowerCase();
    const firstToken = fullName.split(/\s+/)[0] ?? "";
    if (sceneText.includes(fullName)) return true;
    if (firstToken.length >= 3 && new RegExp(`\\b${firstToken}\\b`, "i").test(sceneText)) {
      return true;
    }
    return false;
  });
}

export function buildCharacterContextPayload(characters: CharacterProfile[]) {
  return characters.map((char) => {
    const hasConfirmedProfile = char.status === "confirmed";
    const hasAnalyzedProfile = char.status === "analyzed";

    const clothingList =
      char.visualIdentity.clothing.length > 0
        ? char.visualIdentity.clothing.map(
            (c) =>
              `${c.color} ${c.item}${c.material && c.material !== "Not visually observable" ? ` (${c.material})` : ""}${c.details ? ` — ${c.details}` : ""}`
          )
        : [char.screenplayIdentity.visualAttributesFromScript.clothing];

    const accessoriesList =
      char.visualIdentity.accessories.length > 0
        ? char.visualIdentity.accessories.map(
            (a) =>
              `${a.color && a.color !== "Not specified" ? `${a.color} ` : ""}${a.item}${a.details ? ` (${a.details})` : ""}`
          )
        : char.screenplayIdentity.visualAttributesFromScript.accessories;

    return {
      name: char.name,
      profileStatus: char.status,
      isConfirmedAuthoritativeSource: hasConfirmedProfile,
      referenceNote: hasConfirmedProfile
        ? "AUTHORITATIVE CONFIRMED PROFILE — preserve all established hair, clothing, and accessories verbatim."
        : hasAnalyzedProfile
          ? "ANALYZED REFERENCE PROFILE (not yet director-confirmed) — use extracted traits and note unconfirmed status."
          : "NO CONFIRMED REFERENCE PROFILE — use ONLY screenplay-stated attributes; do not invent unstated clothing or appearance.",
      age: char.screenplayIdentity.age ?? "Not specified",
      screenplayDescription: char.screenplayIdentity.description,
      visualIdentity: {
        face: char.visualIdentity.faceDescription,
        hairStyle: char.visualIdentity.hairStyle,
        hairColor: char.visualIdentity.hairColor,
        eyes: char.visualIdentity.eyeDescription,
        skin: char.visualIdentity.skinAppearance,
        bodySilhouette: char.visualIdentity.bodySilhouette,
        clothing: clothingList,
        accessories: accessoriesList,
        distinctiveFeatures: char.visualIdentity.distinctiveFeatures,
        consolidatedPromptSummary: char.visualIdentity.overallDescription,
      },
    };
  });
}

export function assignServerShotIds(params: {
  sceneId: string;
  rawShots: Array<Omit<StoryboardShot, "id" | "sceneId">>;
}): StoryboardShot[] {
  return params.rawShots.map((shot, idx) => ({
    ...shot,
    id: `shot-${params.sceneId}-${idx + 1}-${globalThis.crypto.randomUUID().slice(0, 8)}`,
    sceneId: params.sceneId,
    shotNumber: idx + 1,
    userEdited: false,
  }));
}

export function countTotalStoryboardShots(project: ProjectState): number {
  return Object.values(project.storyboards).reduce(
    (sum, sb) => sum + sb.shots.length,
    0
  );
}
