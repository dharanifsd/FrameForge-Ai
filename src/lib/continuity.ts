import type { z } from "zod";
import type { continuityModelResponseSchema } from "@/lib/schemas";
import type {
  CharacterProfile,
  ContinuityAnalysisResult,
  ContinuityCategoryKey,
  ContinuityCategoryResult,
  ContinuityCategoryStatus,
  ContinuityIssue,
  ContinuityOverallStatus,
  ContinuityRecommendation,
  EnvironmentProfile,
  ProjectVisualStyle,
  SceneBreakdown,
  StoryboardScene,
  StoryboardShot,
} from "@/types/film";

type RawContinuityModelOutput = z.infer<typeof continuityModelResponseSchema>;
type RawModelCategoryResult = RawContinuityModelOutput["categories"][ContinuityCategoryKey];

const CATEGORY_KEYS: ContinuityCategoryKey[] = [
  "character_appearance",
  "clothing",
  "accessories",
  "environment",
  "lighting",
  "shot_continuity",
];

export function buildContinuityContextPayload(params: {
  filmTitle: string;
  character: CharacterProfile;
  scene: SceneBreakdown;
  storyboardScene?: StoryboardScene;
  shot?: StoryboardShot;
  environment: EnvironmentProfile;
  visualStyle: ProjectVisualStyle;
  hasCharacterReferenceImage: boolean;
  hasEnvironmentReferenceImage: boolean;
}) {
  const {
    filmTitle,
    character,
    scene,
    storyboardScene,
    shot,
    environment,
    visualStyle,
    hasCharacterReferenceImage,
    hasEnvironmentReferenceImage,
  } = params;

  return {
    sourceSeparationNotice:
      "Distinguish established reference facts, screenplay details, and shot-specific expectations. Do not invent unstated facts.",
    establishedCharacterReference: {
      characterName: character.name,
      profileStatus: character.status,
      hasCanonicalReferenceImage: hasCharacterReferenceImage,
      age: character.screenplayIdentity.age ?? "Not specified",
      canonicalVisualDescription: character.visualIdentity.overallDescription,
      faceDescription: character.visualIdentity.faceDescription,
      hair: {
        style: character.visualIdentity.hairStyle,
        color: character.visualIdentity.hairColor,
      },
      eyeDescription: character.visualIdentity.eyeDescription,
      skinAppearance: character.visualIdentity.skinAppearance,
      bodySilhouette: character.visualIdentity.bodySilhouette,
      clothing: character.visualIdentity.clothing,
      accessories: character.visualIdentity.accessories,
      distinctiveFeatures: character.visualIdentity.distinctiveFeatures,
    },
    screenplayContext: {
      filmTitle,
      sceneNumber: scene.scene_number,
      sceneLocation: scene.location,
      sceneTime: scene.time,
      sceneSummary: scene.summary,
      characterScreenplayDescription: character.screenplayIdentity.description,
      scriptHair: character.screenplayIdentity.visualAttributesFromScript.hair,
      scriptClothing:
        character.screenplayIdentity.visualAttributesFromScript.clothing,
      scriptAccessories:
        character.screenplayIdentity.visualAttributesFromScript.accessories,
    },
    shotExpectations: shot
      ? {
          sceneTitle: storyboardScene?.sceneTitle ?? scene.location,
          shotNumber: shot.shotNumber,
          shotType: shot.shotType,
          cameraAngle: shot.cameraAngle,
          cameraMovement: shot.cameraMovement,
          composition: shot.composition,
          expectedAction: shot.characterActions,
          dialogue: shot.dialogue,
          startFrame: shot.startFrame,
          endFrame: shot.endFrame,
          continuityNotes: shot.continuityNotes,
          originalImagePrompt: shot.imagePrompt,
        }
      : {
          note: "No generated storyboard shot found; evaluate against screenplay scene summary and character profile.",
          sceneTitle: scene.location,
          shotNumber: 1,
          sceneSummary: scene.summary,
        },
    environmentContext: {
      hasEnvironmentReferenceImage,
      locationName: environment.locationName,
      interiorOrExterior: environment.interiorOrExterior,
      timeOfDay: environment.timeOfDay,
      architecturalCharacteristics: environment.architecturalCharacteristics,
      backgroundElements: environment.backgroundElements,
      lighting: environment.lighting,
      colorPalette: environment.colorPalette,
      importantProps: environment.importantProps,
      visualStyle,
    },
  };
}

function isOcclusionText(text: string): boolean {
  const lower = text.toLowerCase();
  return (
    lower.includes("not assessable") ||
    lower.includes("not_assessable") ||
    lower.includes("unassessable") ||
    lower.includes("occluded") ||
    lower.includes("out of frame") ||
    lower.includes("outside the frame") ||
    lower.includes("outside the image") ||
    lower.includes("cropped")
  );
}

function normalizeCategoryResult(
  category: RawModelCategoryResult,
  issuesForCategory: ContinuityIssue[],
  rawNotAssessable: string[]
): ContinuityCategoryResult {
  const normalizedObservations = category.observations.map((obs) => {
    const attr = obs.attribute.trim().toLowerCase();
    const inNotAssessableList = rawNotAssessable.some((entry) =>
      entry.toLowerCase().includes(attr)
    );
    const shouldBeNotAssessable =
      obs.status === "mismatch" &&
      (inNotAssessableList ||
        isOcclusionText(obs.observed_value) ||
        isOcclusionText(obs.evidence) ||
        isOcclusionText(obs.explanation));

    const nextStatus = shouldBeNotAssessable
      ? ("not_assessable" as const)
      : obs.status;

    const matchingIssue = issuesForCategory.find(
      (i) => i.attribute.trim().toLowerCase() === attr
    );

    const normalizedSeverity =
      nextStatus !== "mismatch"
        ? undefined
        : obs.severity && obs.severity !== "none"
          ? obs.severity
          : matchingIssue?.severity;

    return {
      attribute: obs.attribute,
      reference_value: obs.reference_value,
      observed_value: obs.observed_value,
      status: nextStatus,
      ...(normalizedSeverity ? { severity: normalizedSeverity } : {}),
      explanation: obs.explanation,
      evidence: obs.evidence,
      confidence_estimate: Math.min(1, Math.max(0, obs.confidence_estimate)),
    };
  });

  const hasMismatch =
    issuesForCategory.length > 0 ||
    normalizedObservations.some((obs) => obs.status === "mismatch");

  const allNotAssessable =
    normalizedObservations.length > 0 &&
    normalizedObservations.every((obs) => obs.status === "not_assessable");

  const hasConsistent = normalizedObservations.some(
    (obs) => obs.status === "consistent"
  );

  let status: ContinuityCategoryStatus;
  if (hasMismatch) {
    status = "mismatch";
  } else if (
    allNotAssessable ||
    (!hasConsistent && category.status === "not_assessable")
  ) {
    status = "not_assessable";
  } else {
    status = "consistent";
  }

  return {
    status,
    observations: normalizedObservations,
  };
}

function isOccludedOrUnassessableIssue(
  issue: ContinuityIssue,
  raw: RawContinuityModelOutput
): boolean {
  const attr = issue.attribute.trim().toLowerCase();
  const catObservations = raw.categories[issue.category].observations;

  const markedNotAssessableInObs = catObservations.some(
    (obs) =>
      obs.status === "not_assessable" &&
      obs.attribute.trim().toLowerCase() === attr
  );
  if (markedNotAssessableInObs) {
    return true;
  }

  const mentionedInNotAssessableList = raw.not_assessable.some((entry) =>
    entry.toLowerCase().includes(attr)
  );
  if (mentionedInNotAssessableList) {
    return true;
  }

  const obsVal = issue.observed_value.toLowerCase();
  return (
    obsVal.includes("not assessable") ||
    obsVal.includes("not_assessable") ||
    obsVal.includes("occluded") ||
    obsVal.includes("out of frame") ||
    obsVal.includes("outside the frame") ||
    obsVal.includes("cropped")
  );
}

export function normalizeContinuityAnalysis(
  raw: RawContinuityModelOutput
): ContinuityAnalysisResult {
  // 1. Filter out contradictory issues for occluded / unassessable attributes,
  //    then normalize remaining issue IDs sequentially server-side.
  const filteredRawIssues = raw.issues.filter(
    (issue) => !isOccludedOrUnassessableIssue(issue, raw)
  );

  const idMap = new Map<string, string>();
  const issues: ContinuityIssue[] = filteredRawIssues.map((issue, idx) => {
    const canonicalId = `issue-${idx + 1}`;
    idMap.set(issue.id, canonicalId);
    return {
      ...issue,
      id: canonicalId,
      confidence: Math.min(1, Math.max(0, issue.confidence)),
    };
  });

  const validIssueIds = new Set(issues.map((i) => i.id));
  const recommendations: ContinuityRecommendation[] = raw.recommendations
    .map((rec, idx) => ({
      ...rec,
      issue_id: idMap.get(rec.issue_id) ?? issues[idx]?.id ?? rec.issue_id,
    }))
    .filter((rec) => validIssueIds.has(rec.issue_id));

  // 2. Normalize each category status consistently against issues & observations
  const categories = {} as Record<
    ContinuityCategoryKey,
    ContinuityCategoryResult
  >;

  for (const key of CATEGORY_KEYS) {
    const issuesForCat = issues.filter((i) => i.category === key);
    categories[key] = normalizeCategoryResult(
      raw.categories[key],
      issuesForCat,
      raw.not_assessable
    );
  }

  // 3. Collect unique not-assessable items (combining raw.not_assessable and not_assessable observations)
  const notAssessableSet = new Set<string>(
    raw.not_assessable.map((item) => item.trim()).filter(Boolean)
  );
  let consistentObservations = 0;
  let notAssessableObservations = 0;

  for (const key of CATEGORY_KEYS) {
    for (const obs of categories[key].observations) {
      if (obs.status === "consistent") {
        consistentObservations += 1;
      } else if (obs.status === "not_assessable") {
        notAssessableObservations += 1;
        notAssessableSet.add(`${obs.attribute}: ${obs.explanation}`);
      }
    }
  }

  const not_assessable = Array.from(notAssessableSet);
  const issue_count = issues.length;
  const consistent_count = consistentObservations;
  const not_assessable_count = Math.max(
    raw.not_assessable.length,
    notAssessableObservations
  );

  /**
   * Centralized deterministic status calculation from validated issues & categories:
   * - FAIL: At least one high or critical discrepancy, >= 2 medium discrepancies,
   *         or >= 2 mismatched categories.
   * - WARNING: Only low-severity discrepancies (or a single medium discrepancy),
   *            or relevant attributes/categories cannot be assessed (not_assessable).
   * - PASS: Zero detected mismatches and no unassessable categories.
   */
  const mismatchCategoriesCount = CATEGORY_KEYS.filter(
    (k) => categories[k].status === "mismatch"
  ).length;
  const notAssessableCategoriesCount = CATEGORY_KEYS.filter(
    (k) => categories[k].status === "not_assessable"
  ).length;
  const hasHighOrCriticalIssue = issues.some(
    (i) => i.severity === "critical" || i.severity === "high"
  );
  const mediumIssuesCount = issues.filter((i) => i.severity === "medium").length;

  let overall_status: ContinuityOverallStatus;
  if (
    hasHighOrCriticalIssue ||
    mediumIssuesCount >= 2 ||
    mismatchCategoriesCount >= 2
  ) {
    overall_status = "fail";
  } else if (
    issue_count > 0 ||
    mismatchCategoriesCount > 0 ||
    notAssessableCategoriesCount > 0
  ) {
    overall_status = "warning";
  } else {
    overall_status = "pass";
  }

  const correctionOnlyPrompt =
    raw.correction_only_prompt.trim() ||
    (issues.length === 0
      ? "No visual corrections required. Preserve all canonical character attributes, wardrobe, accessories, environment, lighting, and camera composition."
      : recommendations
          .map((r) => r.correction_instruction)
          .join(" "));

  return {
    overall_status,
    summary: raw.summary,
    metrics: {
      consistent_count,
      issue_count,
      not_assessable_count,
    },
    categories,
    issues,
    not_assessable,
    recommendations,
    correction_only_prompt: correctionOnlyPrompt,
    corrected_image_prompt: raw.corrected_image_prompt,
    analysis_limitations: raw.analysis_limitations,
  };
}
