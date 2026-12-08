import { GoogleGenAI, type ContentListUnion, type Part, type Schema } from "@google/genai";
import type { z } from "zod";
import { isNotSpecifiedValue } from "@/lib/characters";
import {
  buildContinuityContextPayload,
  normalizeContinuityAnalysis,
} from "@/lib/continuity";
import {
  continuityGeminiResponseSchema,
  continuityModelResponseSchema,
  geminiVisionReferenceGeminiSchema,
  geminiVisionReferenceSchema,
  reconciliationGeminiSchema,
  reconciliationReportSchema,
  screenplayAnalysisSchema,
  screenplayGeminiResponseSchema,
  singleShotGeminiResponseSchema,
  storyboardGeminiResponseSchema,
  storyboardSceneModelSchema,
  storyboardShotModelSchema,
  type AllowedImageMimeType,
} from "@/lib/schemas";
import { buildCharacterContextPayload } from "@/lib/storyboard";
import type {
  AnalyzeErrorResponse,
  CharacterProfile,
  CharacterReconciliationReport,
  CharacterScreenplayIdentity,
  ContinuityAnalysisResult,
  EnvironmentProfile,
  GeminiVisionReferenceAnalysis,
  ProjectVisualStyle,
  ReconciliationItem,
  SceneBreakdown,
  ScreenplayAnalysis,
  StoryboardScene,
  StoryboardShot,
} from "@/types/film";

export class GeminiServiceError extends Error {
  readonly code: AnalyzeErrorResponse["code"];
  readonly statusCode: number;
  readonly details?: string;

  constructor(
    message: string,
    code: AnalyzeErrorResponse["code"],
    statusCode: number,
    details?: string
  ) {
    super(message);
    this.name = "GeminiServiceError";
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }
}

const SCREENPLAY_ANALYST_SYSTEM_INSTRUCTION = `You are an experienced film director, screenplay analyst, and director of photography.
Your task is to transform the provided screenplay text into a structured, production-ready JSON blueprint.

Follow these strict rules:
1. Preserve the screenplay's original narrative completely.
2. Do NOT invent characters, dialogue, plot events, costumes, hair details, or props that are not supported by the screenplay text.
3. Distinguish explicitly stated details from minimal cinematic inferences:
   - For character descriptions, anchor details directly to what the screenplay shows or states; if you include a minimal inference (such as demeanor implied by action), explicitly label it as inferred.
   - For age, personality, and role, use "Not specified" whenever not supported by the text.
   - For relationships, list only explicit relationships shown in the screenplay (return [] if none).
   - For visual_attributes.hair and visual_attributes.clothing, use "Not specified" whenever the screenplay does not state them.
   - For visual_attributes.accessories, list only accessories or personal items explicitly mentioned in the text (return an empty array [] if none).
4. Maintain strict chronological scene ordering and consecutive 1-based scene_number and shot_number values.
5. Break each scene into meaningful, technically accurate cinematic shots using established film grammar (e.g., Establishing wide shot, Medium shot, Close-up, Over-the-shoulder, Insert shot) with realistic camera_angle and camera_movement.
6. Ensure every shot's start_frame and end_frame descriptions depict the opening and closing visual compositions consistent with the shot's action and grounded strictly in the screenplay.
7. Never claim that any visual, frame, or image has been visually verified—you are analyzing text only, and no images were supplied.
8. Return valid JSON matching the requested schema with no markdown code fences or extra commentary.`;

const VISION_REFERENCE_SYSTEM_INSTRUCTION = `You are a meticulous film costume, hair, and visual continuity supervisor analyzing a character reference image.

Follow these strict rules:
1. Describe ONLY what is directly and clearly visible in the provided image.
2. NEVER guess or name a real person's identity, actor name, or character name.
3. Do NOT infer personality, occupation, ethnicity, nationality, religion, or any sensitive personal attributes from appearance.
4. Do NOT invent hidden details, unseen garments, or backstory.
5. Use "Not visually observable" whenever a requested attribute (such as eyes, lower body silhouette, or fabric material) cannot be clearly seen.
6. Describe skin appearance neutrally and objectively (focusing on visible lighting/tone only without demographic labels).
7. Separate direct observations from uncertain or occluded details inside confidence_notes.
8. Never claim to have verified facts that cannot be seen in the image.
9. Return structured JSON matching the schema with no markdown code fences.`;

const RECONCILIATION_SYSTEM_INSTRUCTION = `You are a film continuity supervisor comparing two separate production sources for a character:
1) Screenplay-derived attributes (from script text)
2) Visual reference attributes (observed in an uploaded reference image)

Follow these strict rules:
1. Do NOT treat every difference as an error—screenplay text and visual reference images naturally complement each other.
2. Categorize each compared attribute accurately using one of:
   - "match": Screenplay and reference image explicitly state the same detail.
   - "consistent": Reference image aligns with and refines the screenplay description (e.g., screenplay "blue shirt" vs reference "blue cotton button-down shirt").
   - "additional_detail": Visible in the reference image (e.g., wristwatch, hairstyle detail) where the screenplay gave no detail.
   - "missing_in_script": Visual category (such as face, eyes, skin appearance, silhouette) not described in the screenplay.
   - "missing_in_reference": Mentioned in screenplay (e.g., a handheld prop) but not visible in the uploaded image.
   - "difference": Direct contradiction between screenplay and reference image (e.g., red coat vs green jacket).
3. Always include an item for Character Name (noting it comes from the screenplay source, not guessed from the image), Hair, Clothing, Accessories, and Visual Details Not Specified in Screenplay.
4. Keep notes concise, constructive, and grounded strictly in the provided JSON inputs.`;

const verifiedModels = new Set<string>();
const TRANSIENT_RETRY_DELAYS_MS = [1200, 2400] as const;

function getGeminiConfig(): {
  apiKey: string;
  model: string;
  fallbackModel?: string;
} {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL?.trim();
  const fallbackModel = process.env.GEMINI_FALLBACK_MODEL?.trim() || undefined;

  if (!apiKey) {
    throw new GeminiServiceError(
      "GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY to your .env.local file and restart the server.",
      "MISSING_API_KEY",
      503
    );
  }

  if (!model) {
    throw new GeminiServiceError(
      "GEMINI_MODEL is not configured on the server. Set GEMINI_MODEL in your .env.local file to a Gemini model available to your API key.",
      "MISSING_MODEL",
      503
    );
  }

  return { apiKey, model, fallbackModel };
}

function stripJsonCodeFences(rawText: string): string {
  const trimmed = rawText.trim();
  if (!trimmed.startsWith("```")) {
    return trimmed;
  }
  return trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();
}

function sanitizeErrorText(text: string): string {
  return text
    .replace(/AIza[0-9A-Za-z_-]{10,}/g, "[REDACTED_API_KEY]")
    .replace(/([?&]key=)[^&\s"']+/gi, "$1[REDACTED]")
    .replace(/\bBearer\s+[A-Za-z0-9._-]+/gi, "Bearer [REDACTED]");
}

function extractProviderDetails(error: unknown): {
  status?: number;
  message: string;
} {
  let status: number | undefined;
  if (typeof error === "object" && error !== null && "status" in error) {
    const rawStatus = (error as { status?: unknown }).status;
    if (typeof rawStatus === "number") {
      status = rawStatus;
    }
  }

  const rawMessage =
    error instanceof Error
      ? sanitizeErrorText(error.message)
      : "Unknown Gemini API error.";

  try {
    const parsed = JSON.parse(rawMessage) as {
      error?: { code?: unknown; message?: unknown };
    };
    if (parsed?.error) {
      if (status === undefined && typeof parsed.error.code === "number") {
        status = parsed.error.code;
      }
      if (
        typeof parsed.error.message === "string" &&
        parsed.error.message.trim()
      ) {
        return {
          status,
          message: sanitizeErrorText(parsed.error.message.trim()),
        };
      }
    }
  } catch {
    // rawMessage is plain text, not a serialized JSON error payload.
  }

  return { status, message: rawMessage };
}

function isTransientError(error: unknown): boolean {
  const { status, message } = extractProviderDetails(error);
  const lower = message.toLowerCase();
  return (
    status === 503 ||
    status === 500 ||
    lower.includes("unavailable") ||
    lower.includes("high demand") ||
    lower.includes("overloaded") ||
    lower.includes("try again later")
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function mapProviderError(error: unknown, model: string): GeminiServiceError {
  if (error instanceof GeminiServiceError) {
    return error;
  }

  const { status, message } = extractProviderDetails(error);
  const lower = message.toLowerCase();

  if (
    status === 401 ||
    status === 403 ||
    lower.includes("api key") ||
    lower.includes("permission denied") ||
    lower.includes("unauthorized")
  ) {
    return new GeminiServiceError(
      "Gemini API authentication failed. Verify that your GEMINI_API_KEY in .env.local is valid and active.",
      "AI_SERVICE_ERROR",
      401
    );
  }

  if (
    status === 404 ||
    lower.includes("not found") ||
    lower.includes("is not supported for generatecontent")
  ) {
    verifiedModels.delete(model);
    return new GeminiServiceError(
      `Configured GEMINI_MODEL "${model}" was not found or does not support content generation. Verify the model identifier in .env.local.`,
      "MODEL_NOT_FOUND",
      400
    );
  }

  if (
    status === 429 ||
    lower.includes("quota") ||
    lower.includes("rate limit") ||
    lower.includes("resource exhausted")
  ) {
    return new GeminiServiceError(
      "Gemini API rate limit or quota was exceeded. Please wait a moment and try again.",
      "RATE_LIMITED",
      429
    );
  }

  if (isTransientError(error)) {
    return new GeminiServiceError(
      `Gemini model "${model}" is temporarily experiencing high demand. Please retry in a few moments, or configure a different GEMINI_MODEL in .env.local.`,
      "MODEL_UNAVAILABLE",
      503,
      message
    );
  }

  return new GeminiServiceError(
    "Failed to process request with Gemini. Please try again shortly.",
    "AI_SERVICE_ERROR",
    502,
    process.env.NODE_ENV === "production" ? undefined : message
  );
}

async function ensureModelAvailable(
  ai: GoogleGenAI,
  model: string
): Promise<void> {
  if (verifiedModels.has(model)) {
    return;
  }

  try {
    const modelInfo = await ai.models.get({ model });
    if (
      Array.isArray(modelInfo.supportedActions) &&
      modelInfo.supportedActions.length > 0 &&
      !modelInfo.supportedActions.includes("generateContent")
    ) {
      throw new GeminiServiceError(
        `Configured GEMINI_MODEL "${model}" does not support generateContent. Choose a generative text model in .env.local.`,
        "MODEL_NOT_FOUND",
        400
      );
    }
    verifiedModels.add(model);
  } catch (error) {
    throw mapProviderError(error, model);
  }
}

async function generateWithRetry(params: {
  ai: GoogleGenAI;
  model: string;
  contents: ContentListUnion;
  systemInstruction: string;
  responseSchema: Schema;
  temperature?: number;
}) {
  const { ai, model, contents, systemInstruction, responseSchema, temperature } =
    params;
  await ensureModelAvailable(ai, model);

  let lastError: unknown;
  for (let attempt = 0; attempt <= TRANSIENT_RETRY_DELAYS_MS.length; attempt++) {
    try {
      return await ai.models.generateContent({
        model,
        contents,
        config: {
          systemInstruction,
          temperature: temperature ?? 0.2,
          responseMimeType: "application/json",
          responseSchema,
        },
      });
    } catch (error) {
      lastError = error;
      if (
        isTransientError(error) &&
        attempt < TRANSIENT_RETRY_DELAYS_MS.length
      ) {
        await sleep(TRANSIENT_RETRY_DELAYS_MS[attempt]);
        continue;
      }
      throw mapProviderError(error, model);
    }
  }

  throw mapProviderError(lastError, model);
}

async function runStructuredGeminiCall<T>(params: {
  contents: ContentListUnion;
  systemInstruction: string;
  responseSchema: Schema;
  zodSchema: z.ZodType<T>;
  emptyErrorLabel: string;
  schemaErrorLabel: string;
  temperature?: number;
}): Promise<{ data: T; model: string }> {
  const { apiKey, model, fallbackModel } = getGeminiConfig();
  const ai = new GoogleGenAI({ apiKey });

  let activeModel = model;
  let response;

  try {
    response = await generateWithRetry({
      ai,
      model,
      contents: params.contents,
      systemInstruction: params.systemInstruction,
      responseSchema: params.responseSchema,
      temperature: params.temperature,
    });
  } catch (primaryError) {
    if (
      fallbackModel &&
      fallbackModel !== model &&
      primaryError instanceof GeminiServiceError &&
      primaryError.code === "MODEL_UNAVAILABLE"
    ) {
      activeModel = fallbackModel;
      response = await generateWithRetry({
        ai,
        model: fallbackModel,
        contents: params.contents,
        systemInstruction: params.systemInstruction,
        responseSchema: params.responseSchema,
        temperature: params.temperature,
      });
    } else {
      throw primaryError;
    }
  }

  const finishReason = response.candidates?.[0]?.finishReason;
  const responseText = response.text;

  if (!responseText || !responseText.trim()) {
    const reasonHint = finishReason ? ` (finish reason: ${finishReason})` : "";
    throw new GeminiServiceError(
      `${params.emptyErrorLabel}${reasonHint}.`,
      "INVALID_AI_RESPONSE",
      502
    );
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(stripJsonCodeFences(responseText));
  } catch {
    throw new GeminiServiceError(
      "Gemini returned a response that could not be parsed as valid JSON.",
      "INVALID_AI_RESPONSE",
      502
    );
  }

  const validation = params.zodSchema.safeParse(parsedJson);
  if (!validation.success) {
    const issueSummary = validation.error.issues
      .slice(0, 3)
      .map((issue) => `${issue.path.join(".") || "root"}: ${issue.message}`)
      .join("; ");

    throw new GeminiServiceError(
      params.schemaErrorLabel,
      "INVALID_AI_RESPONSE",
      502,
      issueSummary
    );
  }

  return {
    data: validation.data,
    model: activeModel,
  };
}

export async function analyzeScreenplayWithGemini(
  screenplay: string
): Promise<{ analysis: ScreenplayAnalysis; model: string }> {
  const { data, model } = await runStructuredGeminiCall({
    contents: [
      {
        role: "user",
        parts: [
          {
            text: `Analyze the following screenplay and produce the structured production blueprint JSON.\n\nSCREENPLAY:\n${screenplay}`,
          },
        ],
      },
    ],
    systemInstruction: SCREENPLAY_ANALYST_SYSTEM_INSTRUCTION,
    responseSchema: screenplayGeminiResponseSchema,
    zodSchema: screenplayAnalysisSchema,
    emptyErrorLabel:
      "Gemini returned an empty response. Try shortening or adjusting the screenplay text",
    schemaErrorLabel:
      "The AI output did not match the required screenplay blueprint schema.",
    temperature: 0.2,
  });

  return { analysis: data, model };
}

export async function analyzeCharacterReferenceWithGemini(params: {
  imageBase64: string;
  mimeType: AllowedImageMimeType;
}): Promise<{ visualAnalysis: GeminiVisionReferenceAnalysis; model: string }> {
  const { data, model } = await runStructuredGeminiCall({
    contents: [
      {
        role: "user",
        parts: [
          {
            inlineData: {
              mimeType: params.mimeType,
              data: params.imageBase64,
            },
          },
          {
            text: "Inspect this character reference image and return only directly observable visual attributes as structured JSON. Do not guess identity or infer sensitive personal attributes.",
          },
        ],
      },
    ],
    systemInstruction: VISION_REFERENCE_SYSTEM_INSTRUCTION,
    responseSchema: geminiVisionReferenceGeminiSchema,
    zodSchema: geminiVisionReferenceSchema,
    emptyErrorLabel: "Gemini Vision returned an empty visual analysis response",
    schemaErrorLabel:
      "The Gemini Vision response did not match the required visual reference schema.",
    temperature: 0.1,
  });

  return { visualAnalysis: data, model };
}

function buildDeterministicReconciliation(params: {
  characterName: string;
  screenplayIdentity: CharacterScreenplayIdentity;
  visualAnalysis: GeminiVisionReferenceAnalysis;
}): CharacterReconciliationReport {
  const { characterName, screenplayIdentity, visualAnalysis } = params;
  const scriptAttrs = screenplayIdentity.visualAttributesFromScript;

  const refClothingSummary =
    visualAnalysis.clothing.length > 0
      ? visualAnalysis.clothing
          .map((c) => `${c.color} ${c.item} (${c.material})`)
          .join(", ")
      : "Not visually observable";

  const refAccessoriesSummary =
    visualAnalysis.accessories.length > 0
      ? visualAnalysis.accessories
          .map((a) => `${a.color} ${a.item}`)
          .join(", ")
      : "None observed";

  const items: ReconciliationItem[] = [
    {
      attribute: "Character Name",
      category: "match",
      screenplayValue: characterName,
      referenceValue: "Assigned to reference slot",
      note: "Identity comes from the screenplay profile; vision model does not guess person identity.",
    },
    {
      attribute: "Hair",
      category: isNotSpecifiedValue(scriptAttrs.hair)
        ? "additional_detail"
        : "consistent",
      screenplayValue: scriptAttrs.hair,
      referenceValue: `${visualAnalysis.hair_style} (${visualAnalysis.hair_color})`,
      note: isNotSpecifiedValue(scriptAttrs.hair)
        ? "Additional hair detail extracted from reference image."
        : "Compare screenplay hair description against reference hairstyle and color.",
    },
    {
      attribute: "Clothing",
      category: isNotSpecifiedValue(scriptAttrs.clothing)
        ? "additional_detail"
        : "consistent",
      screenplayValue: scriptAttrs.clothing,
      referenceValue: refClothingSummary,
      note: isNotSpecifiedValue(scriptAttrs.clothing)
        ? "Wardrobe details provided by reference image."
        : "Reference image wardrobe should be checked for continuity against script.",
    },
    {
      attribute: "Accessories",
      category:
        scriptAttrs.accessories.length === 0 &&
        visualAnalysis.accessories.length > 0
          ? "additional_detail"
          : scriptAttrs.accessories.length > 0 &&
              visualAnalysis.accessories.length === 0
            ? "missing_in_reference"
            : "consistent",
      screenplayValue:
        scriptAttrs.accessories.length > 0
          ? scriptAttrs.accessories.join(", ")
          : "Not specified",
      referenceValue: refAccessoriesSummary,
      note: "Accessories compared across screenplay props and reference image items.",
    },
    {
      attribute: "Facial & Visual Details",
      category: "missing_in_script",
      screenplayValue: "Not specified in screenplay",
      referenceValue: `${visualAnalysis.face_description}; Eyes: ${visualAnalysis.eye_description}`,
      note: "Visual specifics supplied by the reference image to anchor storyboard continuity.",
    },
  ];

  return {
    summary: `Reconciled screenplay profile for ${characterName} with observable visual attributes from the uploaded reference image.`,
    items,
    generatedAt: new Date().toISOString(),
  };
}

export async function reconcileCharacterIdentityWithGemini(params: {
  characterName: string;
  screenplayIdentity: CharacterScreenplayIdentity;
  visualAnalysis: GeminiVisionReferenceAnalysis;
}): Promise<CharacterReconciliationReport> {
  const generatedAt = new Date().toISOString();

  try {
    const promptPayload = {
      characterName: params.characterName,
      screenplay: {
        description: params.screenplayIdentity.description,
        age: params.screenplayIdentity.age ?? "Not specified",
        hair: params.screenplayIdentity.visualAttributesFromScript.hair,
        clothing: params.screenplayIdentity.visualAttributesFromScript.clothing,
        accessories:
          params.screenplayIdentity.visualAttributesFromScript.accessories,
      },
      referenceVisualAnalysis: {
        face_description: params.visualAnalysis.face_description,
        hair_style: params.visualAnalysis.hair_style,
        hair_color: params.visualAnalysis.hair_color,
        eye_description: params.visualAnalysis.eye_description,
        clothing: params.visualAnalysis.clothing,
        accessories: params.visualAnalysis.accessories,
        body_silhouette: params.visualAnalysis.body_silhouette,
        distinctive_features: params.visualAnalysis.distinctive_features,
      },
    };

    const { data } = await runStructuredGeminiCall({
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `Compare the screenplay character data and reference image analysis below, and return a structured reconciliation report.\n\nDATA:\n${JSON.stringify(promptPayload, null, 2)}`,
            },
          ],
        },
      ],
      systemInstruction: RECONCILIATION_SYSTEM_INSTRUCTION,
      responseSchema: reconciliationGeminiSchema,
      zodSchema: reconciliationReportSchema.omit({ generatedAt: true }),
      emptyErrorLabel: "Gemini returned an empty reconciliation report",
      schemaErrorLabel:
        "The AI reconciliation output did not match the required schema.",
      temperature: 0.1,
    });

    return {
      summary: data.summary,
      items: data.items,
      generatedAt,
    };
  } catch {
    return buildDeterministicReconciliation(params);
  }
}

const STORYBOARD_DIRECTOR_SYSTEM_INSTRUCTION = `You are an experienced film director and director of photography building a production-ready cinematic storyboard sequence from a screenplay scene.

Follow these strict directing, continuity, and prompt-engineering rules:
1. CINEMATIC SHOT PLANNING (do NOT merely split sentences into shots):
   - Design purposeful shots covering spatial establishing, character entrances/exits, blocking, emotional reactions, and dialogue coverage.
   - Maintain strict physical geography and screenplay chronology. Never invent plot events or dialogue not in the screenplay.
2. CHARACTER VISUAL IDENTITY LOCK:
   - Whenever a character appears in a shot, use their authoritative character profile details (hair, clothing, accessories, facial features, age) consistently across frame descriptions and imagePrompt.
   - Never invent wardrobe or accessory changes unless explicitly stated in the scene.
   - If a character has isConfirmedAuthoritativeSource=false, do NOT invent new appearance details beyond what the screenplay states, and add a clear note such as "Missing confirmed visual reference for <NAME>" in continuityNotes.
3. ENVIRONMENT REUSE:
   - Reuse the provided environment location, INT/EXT, time of day, architectural cues, lighting, color palette, and props consistently across every shot in the scene.
   - If an environment reference image is provided, ground the spatial atmosphere and lighting in it without inventing contradicting architecture.
   - When environment details say "Not specified", keep descriptions grounded without fabricating exact unstated architectural facts.
4. START FRAME & END FRAME COHERENCE:
   - Every shot must have a coherent startFrame and endFrame representing the opening and closing compositions of the SAME continuous shot.
   - Preserve character identity, clothing, and physical room geography between startFrame and endFrame (no teleporting or unexplained camera jumps).
   - For static shots, startFrame and endFrame compositions should be nearly identical; for moving shots, describe a physically plausible progression.
5. PRODUCTION-READY IMAGE & VIDEO PROMPTS:
   - imagePrompt: Combine character visual identity, exact positioning, environment description, camera framing/lens/angle, lighting, mood, and the project's visualStyle. Never claim an image has been generated or verified.
   - videoPrompt: Describe the starting visual state, character action, camera movement, character/environmental motion, ending visual state, pacing/timing suggestion, and explicit identity preservation constraints. Avoid unsupported actions.
6. FACT VS INTERPRETATION TRANSPARENCY:
   - In continuityNotes, explicitly distinguish screenplay-stated facts (dialogue, named props, stated entrances/actions) from AI cinematographic choices or inferred visual details (such as lens selection, camera blocking, or inferred architectural details when environment fields say "Not specified").
7. Return valid JSON matching the exact schema with no markdown fences.`;

export async function generateSceneStoryboardWithGemini(params: {
  filmTitle: string;
  scene: SceneBreakdown;
  sceneHeading: string;
  sceneScriptExcerpt: string;
  characters: CharacterProfile[];
  environment: EnvironmentProfile;
  visualStyle: ProjectVisualStyle;
  environmentImage?: { base64: string; mimeType: AllowedImageMimeType };
}): Promise<{
  sceneTitle: string;
  sceneOverview: string;
  shots: Array<Omit<StoryboardShot, "id" | "sceneId">>;
  model: string;
}> {
  const contextPayload = {
    filmTitle: params.filmTitle,
    sceneNumber: params.scene.scene_number,
    sceneHeading: params.sceneHeading,
    sceneSummary: params.scene.summary,
    originalSceneScript: params.sceneScriptExcerpt,
    preliminaryBeatsFromScriptAnalysis: params.scene.shots,
    projectVisualStyle: params.visualStyle,
    environment: {
      locationName: params.environment.locationName,
      interiorOrExterior: params.environment.interiorOrExterior,
      timeOfDay: params.environment.timeOfDay,
      architecturalCharacteristics:
        params.environment.architecturalCharacteristics,
      backgroundElements: params.environment.backgroundElements,
      lighting: params.environment.lighting,
      colorPalette: params.environment.colorPalette,
      importantProps: params.environment.importantProps,
      notes: params.environment.notes ?? "None",
      hasReferenceImageAttached: Boolean(params.environmentImage),
    },
    charactersInScene: buildCharacterContextPayload(params.characters),
  };

  const parts: Part[] = [];
  if (params.environmentImage) {
    parts.push({
      inlineData: {
        mimeType: params.environmentImage.mimeType,
        data: params.environmentImage.base64,
      },
    });
  }
  parts.push({
    text: `Plan a complete, production-ready cinematic storyboard shot sequence for this scene.\n\nSCENE CONTEXT:\n${JSON.stringify(contextPayload, null, 2)}`,
  });

  const { data, model } = await runStructuredGeminiCall({
    contents: [{ role: "user", parts }],
    systemInstruction: STORYBOARD_DIRECTOR_SYSTEM_INSTRUCTION,
    responseSchema: storyboardGeminiResponseSchema,
    zodSchema: storyboardSceneModelSchema,
    emptyErrorLabel: "Gemini returned an empty storyboard response",
    schemaErrorLabel:
      "The AI storyboard output did not match the required shot schema.",
    temperature: 0.25,
  });

  return {
    sceneTitle: data.sceneTitle,
    sceneOverview: data.sceneOverview,
    shots: data.shots,
    model,
  };
}

export async function regenerateSingleShotWithGemini(params: {
  filmTitle: string;
  scene: SceneBreakdown;
  sceneHeading: string;
  sceneScriptExcerpt: string;
  characters: CharacterProfile[];
  environment: EnvironmentProfile;
  visualStyle: ProjectVisualStyle;
  targetShot: StoryboardShot;
  previousShot?: StoryboardShot;
  nextShot?: StoryboardShot;
  environmentImage?: { base64: string; mimeType: AllowedImageMimeType };
}): Promise<{
  shot: Omit<StoryboardShot, "id" | "sceneId">;
  model: string;
}> {
  const contextPayload = {
    filmTitle: params.filmTitle,
    sceneHeading: params.sceneHeading,
    sceneSummary: params.scene.summary,
    originalSceneScript: params.sceneScriptExcerpt,
    projectVisualStyle: params.visualStyle,
    environment: params.environment,
    charactersInScene: buildCharacterContextPayload(params.characters),
    shotToRegenerate: {
      shotNumber: params.targetShot.shotNumber,
      currentShotType: params.targetShot.shotType,
      currentPurpose: params.targetShot.shotPurpose,
      currentActions: params.targetShot.characterActions,
      currentDialogue: params.targetShot.dialogue,
    },
    previousShotContext: params.previousShot
      ? {
          shotNumber: params.previousShot.shotNumber,
          shotType: params.previousShot.shotType,
          endFrame: params.previousShot.endFrame,
        }
      : null,
    nextShotContext: params.nextShot
      ? {
          shotNumber: params.nextShot.shotNumber,
          shotType: params.nextShot.shotType,
          startFrame: params.nextShot.startFrame,
        }
      : null,
  };

  const parts: Part[] = [];
  if (params.environmentImage) {
    parts.push({
      inlineData: {
        mimeType: params.environmentImage.mimeType,
        data: params.environmentImage.base64,
      },
    });
  }
  parts.push({
    text: `Regenerate ONLY Shot #${params.targetShot.shotNumber} so it fits seamlessly between the previous and next shots while improving framing, continuity, and image/video prompts.\n\nCONTEXT:\n${JSON.stringify(contextPayload, null, 2)}`,
  });

  const { data, model } = await runStructuredGeminiCall({
    contents: [{ role: "user", parts }],
    systemInstruction: STORYBOARD_DIRECTOR_SYSTEM_INSTRUCTION,
    responseSchema: singleShotGeminiResponseSchema,
    zodSchema: storyboardShotModelSchema,
    emptyErrorLabel: "Gemini returned an empty regenerated shot response",
    schemaErrorLabel:
      "The regenerated shot output did not match the required shot schema.",
    temperature: 0.3,
  });

  return {
    shot: {
      ...data,
      shotNumber: params.targetShot.shotNumber,
    },
    model,
  };
}

const CONTINUITY_SUPERVISOR_SYSTEM_INSTRUCTION = `You are a senior film continuity supervisor auditing an AI-generated cinematic frame against canonical character references, optional environment references, screenplay details, and storyboard shot plans.

Follow these strict visual continuity & reasoning rules:
1. THIS IS VISUAL CONSISTENCY ASSESSMENT, NOT BIOMETRIC IDENTITY AUTHENTICATION:
   - Compare visible appearance, hair style, hair color, facial hair, clothing, accessories, environment, lighting, and shot blocking.
   - NEVER claim biometric identity verification.
2. ATTRIBUTE-LEVEL EVALUATION ACROSS ALL 6 CATEGORIES (score every applicable attribute individually; set severity="none" unless status="mismatch"):
   - character_appearance: Facial appearance, Hairstyle, Hair color, Facial hair.
   - clothing: Garment type, Shirt color, Sleeve length, Trouser color, Footwear.
   - accessories: Wristwatch, Jewelry, Other established accessories (bags, etc.).
   - environment: Architecture, Flooring, Walls, Furniture, Important props.
   - lighting: Time-of-day consistency, Light direction, Lighting conditions.
   - shot_continuity: Character positioning, Expected character action, Scene-specific visual requirements.
3. CRITICAL OCCLUSION & FRAMING RULE:
   - Before marking any accessory, garment (such as trousers or footwear in a medium/close shot), or environment detail as missing, FIRST verify whether that body area or room element is actually visible in the frame.
   - If the wrist/arm, ear, or lower body is outside the image crop, hidden behind the torso, or covered by clothing/objects, you MUST set that observation's status to "not_assessable", severity="none", add it to not_assessable[], and you MUST NOT add an entry to issues[] or mark it as "mismatch".
   - Only flag an attribute as a "mismatch" when the relevant area IS clearly visible in the generated frame and visibly contradicts the reference.
   - Do NOT flag intentional changes in camera angle, shot size, or composition between a character portrait and a cinematic shot as continuity errors.
4. DISTINGUISH SOURCES & PRESERVE UNCERTAINTY:
   - Clearly separate established reference facts, screenplay details, shot-specific expectations, and direct visual observations.
   - Confidence numbers (0 to 1) are uncalibrated AI model estimates—never present them as calibrated probabilities, keep them conservative when lighting/resolution is ambiguous, and note limitations in analysis_limitations.
5. SURGICAL CORRECTION PROMPTS (TWO OUTPUTS):
   - For every detected issue in issues[], produce a corresponding recommendation in recommendations[] referencing issue_id.
   - correction_only_prompt: Provide concise, surgical edit instructions that fix ONLY the detected mismatches and explicitly list every already-consistent trait to preserve (face, hairstyle, consistent clothing details, consistent accessories, character position, environment, lighting, and camera composition), without rewriting the entire scene. If zero issues exist, state that no corrections are needed and all canonical elements should be preserved.
   - corrected_image_prompt: Provide the complete, self-contained corrected image-generation prompt retaining the original storyboard composition, action, location, lighting, and consistent traits with detected mismatches fixed—never inventing new objects or changing the narrative.
6. Return valid JSON matching the requested schema with no markdown fences.`;

export async function analyzeContinuityWithGemini(params: {
  filmTitle: string;
  character: CharacterProfile;
  scene: SceneBreakdown;
  storyboardScene?: StoryboardScene;
  shot?: StoryboardShot;
  environment: EnvironmentProfile;
  visualStyle: ProjectVisualStyle;
  generatedFrameImage: { base64: string; mimeType: AllowedImageMimeType };
  canonicalCharacterImage?: { base64: string; mimeType: AllowedImageMimeType };
  environmentImage?: { base64: string; mimeType: AllowedImageMimeType };
}): Promise<{ analysis: ContinuityAnalysisResult; model: string }> {
  const contextPayload = buildContinuityContextPayload({
    filmTitle: params.filmTitle,
    character: params.character,
    scene: params.scene,
    storyboardScene: params.storyboardScene,
    shot: params.shot,
    environment: params.environment,
    visualStyle: params.visualStyle,
    hasCharacterReferenceImage: Boolean(params.canonicalCharacterImage),
    hasEnvironmentReferenceImage: Boolean(params.environmentImage),
  });

  const parts: Part[] = [];

  if (params.canonicalCharacterImage) {
    parts.push({
      text: `[IMAGE: CANONICAL CHARACTER REFERENCE FOR "${params.character.name}"]`,
    });
    parts.push({
      inlineData: {
        mimeType: params.canonicalCharacterImage.mimeType,
        data: params.canonicalCharacterImage.base64,
      },
    });
  }

  if (params.environmentImage) {
    parts.push({
      text: `[IMAGE: ENVIRONMENT REFERENCE FOR "${params.environment.locationName}"]`,
    });
    parts.push({
      inlineData: {
        mimeType: params.environmentImage.mimeType,
        data: params.environmentImage.base64,
      },
    });
  }

  parts.push({
    text: `[IMAGE: GENERATED CINEMATIC FRAME TO AUDIT]`,
  });
  parts.push({
    inlineData: {
      mimeType: params.generatedFrameImage.mimeType,
      data: params.generatedFrameImage.base64,
    },
  });

  parts.push({
    text: `Audit the GENERATED CINEMATIC FRAME against the supplied reference image(s) and production context below. Report consistent attributes, true visible mismatches, unassessable/occluded details, actionable corrections, and a corrected image prompt.\n\nPRODUCTION CONTEXT:\n${JSON.stringify(contextPayload, null, 2)}`,
  });

  const { data, model } = await runStructuredGeminiCall({
    contents: [{ role: "user", parts }],
    systemInstruction: CONTINUITY_SUPERVISOR_SYSTEM_INSTRUCTION,
    responseSchema: continuityGeminiResponseSchema,
    zodSchema: continuityModelResponseSchema,
    emptyErrorLabel:
      "Gemini Vision returned an empty continuity analysis response",
    schemaErrorLabel:
      "The AI continuity report did not match the required schema.",
    temperature: 0.1,
  });

  return {
    analysis: normalizeContinuityAnalysis(data),
    model,
  };
}
