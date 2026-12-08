import { Type, type Schema } from "@google/genai";
import { z } from "zod";

export const SCREENPLAY_MIN_LENGTH = 20;
export const SCREENPLAY_MAX_LENGTH = 60_000;

export const MAX_IMAGE_SIZE_BYTES = 8 * 1024 * 1024;
export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type AllowedImageMimeType = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];

export const analyzeRequestSchema = z.object({
  screenplay: z
    .string({ error: "Screenplay text must be a string." })
    .transform((value) => value.trim())
    .refine((value) => value.length > 0, {
      message: "Screenplay text cannot be empty.",
    })
    .refine((value) => value.length >= SCREENPLAY_MIN_LENGTH, {
      message: `Screenplay text is too short. Provide at least ${SCREENPLAY_MIN_LENGTH} characters.`,
    })
    .refine((value) => value.length <= SCREENPLAY_MAX_LENGTH, {
      message: `Screenplay text exceeds the maximum limit of ${SCREENPLAY_MAX_LENGTH.toLocaleString()} characters.`,
    }),
});

export const visualAttributesSchema = z.object({
  hair: z.string().trim().min(1),
  clothing: z.string().trim().min(1),
  accessories: z.array(z.string().trim().min(1)),
});

export const characterProfileSchema = z.object({
  name: z.string().trim().min(1),
  description: z.string().trim().min(1),
  age: z.string().trim().min(1).optional(),
  personality: z.string().trim().min(1).optional(),
  role: z.string().trim().min(1).optional(),
  relationships: z.array(z.string().trim().min(1)).optional(),
  visual_attributes: visualAttributesSchema,
});

export const shotBreakdownSchema = z.object({
  shot_number: z.number().int().positive(),
  shot_type: z.string().trim().min(1),
  camera_angle: z.string().trim().min(1),
  camera_movement: z.string().trim().min(1),
  action: z.string().trim().min(1),
  start_frame: z.string().trim().min(1),
  end_frame: z.string().trim().min(1),
});

export const sceneBreakdownSchema = z.object({
  scene_number: z.number().int().positive(),
  location: z.string().trim().min(1),
  time: z.string().trim().min(1),
  summary: z.string().trim().min(1),
  shots: z.array(shotBreakdownSchema).min(1),
});

export const screenplayAnalysisSchema = z.object({
  title: z.string().trim().min(1),
  logline: z.string().trim().min(1),
  characters: z.array(characterProfileSchema),
  locations: z.array(z.string().trim().min(1)),
  scenes: z.array(sceneBreakdownSchema).min(1),
});

export const screenplayGeminiResponseSchema: Schema = {
  type: Type.OBJECT,
  description: "Structured production blueprint extracted from a screenplay.",
  required: ["title", "logline", "characters", "locations", "scenes"],
  propertyOrdering: ["title", "logline", "characters", "locations", "scenes"],
  properties: {
    title: {
      type: Type.STRING,
      description:
        "Film title if explicitly stated in the screenplay, otherwise a concise descriptive working title derived strictly from the text.",
    },
    logline: {
      type: Type.STRING,
      description:
        "A single-sentence story summary preserving the screenplay's original narrative without inventing plot points.",
    },
    characters: {
      type: Type.ARRAY,
      description: "Characters present in the screenplay.",
      items: {
        type: Type.OBJECT,
        required: [
          "name",
          "description",
          "age",
          "personality",
          "role",
          "relationships",
          "visual_attributes",
        ],
        propertyOrdering: [
          "name",
          "description",
          "age",
          "personality",
          "role",
          "relationships",
          "visual_attributes",
        ],
        properties: {
          name: {
            type: Type.STRING,
            description: "Character name as used in the screenplay.",
          },
          description: {
            type: Type.STRING,
            description:
              "Appearance and personality details explicitly supported by the screenplay. Clearly distinguish explicit facts from minimal inferences.",
          },
          age: {
            type: Type.STRING,
            description:
              'Age or age bracket if explicitly stated in the screenplay (e.g., "30s"), otherwise "Not specified".',
          },
          personality: {
            type: Type.STRING,
            description:
              'Personality traits grounded in dialogue or action, or "Not specified".',
          },
          role: {
            type: Type.STRING,
            description:
              'Narrative role supported by the script (e.g., "Protagonist", "Stationmaster"), or "Not specified".',
          },
          relationships: {
            type: Type.ARRAY,
            description:
              "Explicit relationships to other characters shown in the screenplay. Empty array if none stated.",
            items: {
              type: Type.STRING,
            },
          },
          visual_attributes: {
            type: Type.OBJECT,
            required: ["hair", "clothing", "accessories"],
            propertyOrdering: ["hair", "clothing", "accessories"],
            properties: {
              hair: {
                type: Type.STRING,
                description:
                  'Hair description if stated in the screenplay, otherwise "Not specified".',
              },
              clothing: {
                type: Type.STRING,
                description:
                  'Clothing description if stated in the screenplay, otherwise "Not specified".',
              },
              accessories: {
                type: Type.ARRAY,
                description:
                  "Only known accessories or personal props explicitly mentioned for this character. Empty array if none are stated.",
                items: {
                  type: Type.STRING,
                },
              },
            },
          },
        },
      },
    },
    locations: {
      type: Type.ARRAY,
      description: "Distinct locations appearing in the screenplay.",
      items: {
        type: Type.STRING,
      },
    },
    scenes: {
      type: Type.ARRAY,
      description: "Chronological breakdown of scenes from the screenplay.",
      items: {
        type: Type.OBJECT,
        required: ["scene_number", "location", "time", "summary", "shots"],
        propertyOrdering: [
          "scene_number",
          "location",
          "time",
          "summary",
          "shots",
        ],
        properties: {
          scene_number: {
            type: Type.INTEGER,
            description: "1-based chronological scene number.",
          },
          location: {
            type: Type.STRING,
            description: "Scene location from the slugline or action.",
          },
          time: {
            type: Type.STRING,
            description:
              'Time of day from the slugline or action (e.g., Night, Morning), or "Not specified".',
          },
          summary: {
            type: Type.STRING,
            description:
              "Concise factual summary of what happens in this scene.",
          },
          shots: {
            type: Type.ARRAY,
            description:
              "Meaningful cinematic shots covering the beats of the scene in chronological order.",
            items: {
              type: Type.OBJECT,
              required: [
                "shot_number",
                "shot_type",
                "camera_angle",
                "camera_movement",
                "action",
                "start_frame",
                "end_frame",
              ],
              propertyOrdering: [
                "shot_number",
                "shot_type",
                "camera_angle",
                "camera_movement",
                "action",
                "start_frame",
                "end_frame",
              ],
              properties: {
                shot_number: {
                  type: Type.INTEGER,
                  description: "1-based shot number within the scene.",
                },
                shot_type: {
                  type: Type.STRING,
                  description:
                    "Technical shot size/type (e.g., Establishing wide shot, Medium close-up, Over-the-shoulder).",
                },
                camera_angle: {
                  type: Type.STRING,
                  description:
                    "Camera angle (e.g., Eye level, Low angle, High angle, Dutch tilt).",
                },
                camera_movement: {
                  type: Type.STRING,
                  description:
                    "Camera movement (e.g., Static, Slow dolly in, Steadicam tracking, Pan left).",
                },
                action: {
                  type: Type.STRING,
                  description:
                    "Visual description of the action in the shot grounded strictly in the screenplay.",
                },
                start_frame: {
                  type: Type.STRING,
                  description:
                    "Opening composition of the shot consistent with the action and screenplay details.",
                },
                end_frame: {
                  type: Type.STRING,
                  description:
                    "Final composition of the shot consistent with the action and screenplay details.",
                },
              },
            },
          },
        },
      },
    },
  },
};

export const clothingItemSchema = z.object({
  item: z.string().trim().min(1),
  color: z.string().trim().min(1),
  material: z.string().trim().min(1),
  details: z.string().trim().default(""),
});

export const accessoryItemSchema = z.object({
  item: z.string().trim().min(1),
  color: z.string().trim().min(1),
  details: z.string().trim().default(""),
});

export const geminiVisionReferenceSchema = z.object({
  face_description: z.string().trim().min(1),
  hair_style: z.string().trim().min(1),
  hair_color: z.string().trim().min(1),
  eye_description: z.string().trim().min(1),
  skin_appearance: z.string().trim().min(1),
  clothing: z.array(clothingItemSchema),
  accessories: z.array(accessoryItemSchema),
  body_silhouette: z.string().trim().min(1),
  distinctive_features: z.array(z.string().trim().min(1)),
  overall_visual_description: z.string().trim().min(1),
  confidence_notes: z.array(z.string().trim().min(1)),
});

export const geminiVisionReferenceGeminiSchema: Schema = {
  type: Type.OBJECT,
  description:
    "Strictly observable visual characteristics extracted from a character reference image.",
  required: [
    "face_description",
    "hair_style",
    "hair_color",
    "eye_description",
    "skin_appearance",
    "clothing",
    "accessories",
    "body_silhouette",
    "distinctive_features",
    "overall_visual_description",
    "confidence_notes",
  ],
  propertyOrdering: [
    "face_description",
    "hair_style",
    "hair_color",
    "eye_description",
    "skin_appearance",
    "clothing",
    "accessories",
    "body_silhouette",
    "distinctive_features",
    "overall_visual_description",
    "confidence_notes",
  ],
  properties: {
    face_description: {
      type: Type.STRING,
      description:
        'Objective, visible facial geometry and expression, or "Not visually observable".',
    },
    hair_style: {
      type: Type.STRING,
      description:
        'Observed hair length, parting, texture, or styling, or "Not visually observable".',
    },
    hair_color: {
      type: Type.STRING,
      description: 'Observed hair color, or "Not visually observable".',
    },
    eye_description: {
      type: Type.STRING,
      description:
        'Observed eye color/visibility/eyewear framing if clearly visible, or "Not visually observable".',
    },
    skin_appearance: {
      type: Type.STRING,
      description:
        'Neutral, factual description of visible skin tone/lighting/texture without inferring ethnicity, or "Not visually observable".',
    },
    clothing: {
      type: Type.ARRAY,
      description: "Visible garments only.",
      items: {
        type: Type.OBJECT,
        required: ["item", "color", "material", "details"],
        propertyOrdering: ["item", "color", "material", "details"],
        properties: {
          item: { type: Type.STRING },
          color: { type: Type.STRING },
          material: {
            type: Type.STRING,
            description:
              'Apparent fabric/material if observable, or "Not visually observable".',
          },
          details: { type: Type.STRING },
        },
      },
    },
    accessories: {
      type: Type.ARRAY,
      description: "Visible accessories, jewelry, eyewear, or handheld items.",
      items: {
        type: Type.OBJECT,
        required: ["item", "color", "details"],
        propertyOrdering: ["item", "color", "details"],
        properties: {
          item: { type: Type.STRING },
          color: { type: Type.STRING },
          details: { type: Type.STRING },
        },
      },
    },
    body_silhouette: {
      type: Type.STRING,
      description:
        'Visible framing/posture/silhouette only if observable in the frame, or "Not visually observable".',
    },
    distinctive_features: {
      type: Type.ARRAY,
      description:
        "Visible distinguishing marks, scars, freckles, or styling cues clearly seen in the image.",
      items: { type: Type.STRING },
    },
    overall_visual_description: {
      type: Type.STRING,
      description:
        "Consolidated, production-ready visual prompt summary using only directly observable details.",
    },
    confidence_notes: {
      type: Type.ARRAY,
      description:
        "Explicit notes separating direct visual observations from low-confidence/occluded/lighting-dependent details.",
      items: { type: Type.STRING },
    },
  },
};

export const reconciliationCategorySchema = z.enum([
  "match",
  "consistent",
  "additional_detail",
  "missing_in_script",
  "missing_in_reference",
  "difference",
]);

export const reconciliationItemSchema = z.object({
  attribute: z.string().trim().min(1),
  category: reconciliationCategorySchema,
  screenplayValue: z.string().trim().min(1),
  referenceValue: z.string().trim().min(1),
  note: z.string().trim().min(1),
});

export const reconciliationReportSchema = z.object({
  summary: z.string().trim().min(1),
  items: z.array(reconciliationItemSchema).min(1),
  generatedAt: z.string().trim().min(1),
});

export const reconciliationGeminiSchema: Schema = {
  type: Type.OBJECT,
  description:
    "Structured reconciliation comparing screenplay character attributes against reference image observations.",
  required: ["summary", "items"],
  propertyOrdering: ["summary", "items"],
  properties: {
    summary: {
      type: Type.STRING,
      description:
        "Concise summary of alignment and complementary details between screenplay and reference image.",
    },
    items: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: [
          "attribute",
          "category",
          "screenplayValue",
          "referenceValue",
          "note",
        ],
        propertyOrdering: [
          "attribute",
          "category",
          "screenplayValue",
          "referenceValue",
          "note",
        ],
        properties: {
          attribute: { type: Type.STRING },
          category: {
            type: Type.STRING,
            format: "enum",
            enum: [
              "match",
              "consistent",
              "additional_detail",
              "missing_in_script",
              "missing_in_reference",
              "difference",
            ],
          },
          screenplayValue: { type: Type.STRING },
          referenceValue: { type: Type.STRING },
          note: { type: Type.STRING },
        },
      },
    },
  },
};

export const characterStatusSchema = z.enum([
  "pending",
  "analyzed",
  "confirmed",
]);

export const characterProfileRecordSchema = z.object({
  id: z.string().trim().min(1),
  name: z.string().trim().min(1),
  screenplayIdentity: z.object({
    description: z.string().trim().min(1),
    age: z.string().trim().optional(),
    personality: z.string().trim().optional(),
    role: z.string().trim().optional(),
    relationships: z.array(z.string().trim()),
    scenes: z.array(z.number().int().positive()),
    visualAttributesFromScript: visualAttributesSchema,
  }),
  visualIdentity: z.object({
    faceDescription: z.string().trim().min(1),
    hairStyle: z.string().trim().min(1),
    hairColor: z.string().trim().min(1),
    eyeDescription: z.string().trim().min(1),
    skinAppearance: z.string().trim().min(1),
    clothing: z.array(clothingItemSchema),
    accessories: z.array(accessoryItemSchema),
    bodySilhouette: z.string().trim().min(1),
    distinctiveFeatures: z.array(z.string().trim()),
    overallDescription: z.string().trim().min(1),
    confidenceNotes: z.array(z.string().trim()),
  }),
  reconciliation: reconciliationReportSchema.optional(),
  referenceImageId: z.string().trim().optional(),
  referenceImageUrl: z.string().trim().optional(),
  status: characterStatusSchema,
  createdAt: z.string().trim().min(1),
  updatedAt: z.string().trim().min(1),
});

export const characterPatchSchema = z.object({
  screenplayIdentity: z
    .object({
      description: z.string().trim().min(1).optional(),
      age: z.string().trim().optional(),
      personality: z.string().trim().optional(),
      role: z.string().trim().optional(),
      relationships: z.array(z.string().trim().min(1)).optional(),
    })
    .optional(),
  visualIdentity: z
    .object({
      faceDescription: z.string().trim().min(1).optional(),
      hairStyle: z.string().trim().min(1).optional(),
      hairColor: z.string().trim().min(1).optional(),
      eyeDescription: z.string().trim().min(1).optional(),
      skinAppearance: z.string().trim().min(1).optional(),
      clothing: z.array(clothingItemSchema).optional(),
      accessories: z.array(accessoryItemSchema).optional(),
      bodySilhouette: z.string().trim().min(1).optional(),
      distinctiveFeatures: z.array(z.string().trim().min(1)).optional(),
      overallDescription: z.string().trim().min(1).optional(),
      confidenceNotes: z.array(z.string().trim().min(1)).optional(),
    })
    .optional(),
  referenceImageId: z.string().trim().nullable().optional(),
  referenceImageUrl: z.string().trim().nullable().optional(),
  status: characterStatusSchema.optional(),
});

// ============================================================================
// Milestone 3: Storyboard, Environment & Visual Style Schemas
// ============================================================================

export const DEFAULT_VISUAL_STYLE = {
  stylePreset: "Cinematic Realism",
  aspectRatio: "2.39:1",
  colorPalette: "Naturalistic filmic contrast with grounded practical tones",
  lightingStyle: "Motivated natural and practical lighting, soft shadows",
  cameraLook: "35mm cinema prime lenses, shallow depth of field, subtle film grain",
} as const;

export const projectVisualStyleSchema = z.object({
  stylePreset: z.string().trim().min(1),
  aspectRatio: z.string().trim().min(1),
  colorPalette: z.string().trim().min(1),
  lightingStyle: z.string().trim().min(1),
  cameraLook: z.string().trim().min(1),
});

export const environmentProfileSchema = z.object({
  id: z.string().trim().min(1),
  locationName: z.string().trim().min(1),
  interiorOrExterior: z.enum(["INT", "EXT", "INT/EXT", "Not specified"]),
  timeOfDay: z.string().trim().min(1),
  architecturalCharacteristics: z.string().trim().min(1),
  backgroundElements: z.string().trim().min(1),
  lighting: z.string().trim().min(1),
  colorPalette: z.string().trim().min(1),
  importantProps: z.array(z.string().trim().min(1)),
  referenceImageId: z.string().trim().optional(),
  referenceImageUrl: z.string().trim().optional(),
  notes: z.string().trim().optional(),
  updatedAt: z.string().trim().min(1),
});

export const environmentPatchSchema = z.object({
  interiorOrExterior: z
    .enum(["INT", "EXT", "INT/EXT", "Not specified"])
    .optional(),
  timeOfDay: z.string().trim().min(1).optional(),
  architecturalCharacteristics: z.string().trim().min(1).optional(),
  backgroundElements: z.string().trim().min(1).optional(),
  lighting: z.string().trim().min(1).optional(),
  colorPalette: z.string().trim().min(1).optional(),
  importantProps: z.array(z.string().trim().min(1)).optional(),
  referenceImageId: z.string().trim().nullable().optional(),
  referenceImageUrl: z.string().trim().nullable().optional(),
  notes: z.string().trim().optional(),
});

export const frameDescriptionSchema = z.object({
  description: z.string().trim().min(1),
  composition: z.string().trim().min(1),
  characterPositions: z.string().trim().min(1),
  environmentDetails: z.string().trim().min(1),
  lighting: z.string().trim().min(1),
});

export const storyboardShotModelSchema = z.object({
  shotNumber: z.number().int().positive(),
  shotType: z.string().trim().min(1),
  cameraAngle: z.string().trim().min(1),
  cameraMovement: z.string().trim().min(1),
  lensSuggestion: z.string().trim().min(1),
  composition: z.string().trim().min(1),
  shotPurpose: z.string().trim().min(1),
  characters: z.array(z.string().trim().min(1)),
  characterActions: z.string().trim().min(1),
  dialogue: z.string().trim().default("None"),
  soundDesign: z.string().trim().min(1),
  startFrame: frameDescriptionSchema,
  endFrame: frameDescriptionSchema,
  imagePrompt: z.string().trim().min(1),
  videoPrompt: z.string().trim().min(1),
  continuityNotes: z.array(z.string().trim().min(1)),
});

export const storyboardSceneModelSchema = z.object({
  sceneTitle: z.string().trim().min(1),
  sceneOverview: z.string().trim().min(1),
  shots: z.array(storyboardShotModelSchema).min(1),
});

const frameGeminiSchema: Schema = {
  type: Type.OBJECT,
  required: [
    "description",
    "composition",
    "characterPositions",
    "environmentDetails",
    "lighting",
  ],
  propertyOrdering: [
    "description",
    "composition",
    "characterPositions",
    "environmentDetails",
    "lighting",
  ],
  properties: {
    description: { type: Type.STRING },
    composition: { type: Type.STRING },
    characterPositions: { type: Type.STRING },
    environmentDetails: { type: Type.STRING },
    lighting: { type: Type.STRING },
  },
};

const shotGeminiSchema: Schema = {
  type: Type.OBJECT,
  required: [
    "shotNumber",
    "shotType",
    "cameraAngle",
    "cameraMovement",
    "lensSuggestion",
    "composition",
    "shotPurpose",
    "characters",
    "characterActions",
    "dialogue",
    "soundDesign",
    "startFrame",
    "endFrame",
    "imagePrompt",
    "videoPrompt",
    "continuityNotes",
  ],
  propertyOrdering: [
    "shotNumber",
    "shotType",
    "cameraAngle",
    "cameraMovement",
    "lensSuggestion",
    "composition",
    "shotPurpose",
    "characters",
    "characterActions",
    "dialogue",
    "soundDesign",
    "startFrame",
    "endFrame",
    "imagePrompt",
    "videoPrompt",
    "continuityNotes",
  ],
  properties: {
    shotNumber: { type: Type.INTEGER },
    shotType: { type: Type.STRING },
    cameraAngle: { type: Type.STRING },
    cameraMovement: { type: Type.STRING },
    lensSuggestion: { type: Type.STRING },
    composition: { type: Type.STRING },
    shotPurpose: { type: Type.STRING },
    characters: { type: Type.ARRAY, items: { type: Type.STRING } },
    characterActions: { type: Type.STRING },
    dialogue: { type: Type.STRING },
    soundDesign: { type: Type.STRING },
    startFrame: frameGeminiSchema,
    endFrame: frameGeminiSchema,
    imagePrompt: { type: Type.STRING },
    videoPrompt: { type: Type.STRING },
    continuityNotes: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
};

export const storyboardGeminiResponseSchema: Schema = {
  type: Type.OBJECT,
  description: "Cinematic storyboard shot sequence for a screenplay scene.",
  required: ["sceneTitle", "sceneOverview", "shots"],
  propertyOrdering: ["sceneTitle", "sceneOverview", "shots"],
  properties: {
    sceneTitle: { type: Type.STRING },
    sceneOverview: { type: Type.STRING },
    shots: {
      type: Type.ARRAY,
      items: shotGeminiSchema,
    },
  },
};

export const singleShotGeminiResponseSchema: Schema = shotGeminiSchema;

export const storyboardShotSchema = storyboardShotModelSchema.extend({
  id: z.string().trim().min(1),
  sceneId: z.string().trim().min(1),
  userEdited: z.boolean().optional(),
});

export const storyboardSceneSchema = z.object({
  id: z.string().trim().min(1),
  projectId: z.string().trim().min(1),
  sceneId: z.string().trim().min(1),
  sceneNumber: z.number().int().positive(),
  sceneTitle: z.string().trim().min(1),
  sceneOverview: z.string().trim().min(1),
  environmentId: z.string().trim().min(1),
  shots: z.array(storyboardShotSchema),
  status: z.enum(["pending", "generated", "edited"]),
  model: z.string().optional(),
  createdAt: z.string().trim().min(1),
  updatedAt: z.string().trim().min(1),
});

export const generateStoryboardRequestSchema = z.object({
  sceneId: z.string().trim().min(1, "sceneId is required."),
  projectId: z.string().trim().min(1).optional(),
  confirmOverwrite: z.boolean().optional(),
});

export const regenerateShotRequestSchema = z.object({
  sceneId: z.string().trim().min(1, "sceneId is required."),
  shotId: z.string().trim().min(1, "shotId is required."),
  projectId: z.string().trim().min(1).optional(),
  confirmOverwrite: z.boolean().optional(),
});

export const storyboardPatchSchema = z.object({
  sceneTitle: z.string().trim().min(1).optional(),
  sceneOverview: z.string().trim().min(1).optional(),
  shot: storyboardShotSchema.optional(),
});

// ============================================================================
// Milestone 4: Continuity Guardian Schemas
// ============================================================================

export const continuityOverallStatusSchema = z.enum(["pass", "warning", "fail"]);
export const continuityCategoryStatusSchema = z.enum([
  "consistent",
  "mismatch",
  "not_assessable",
]);
export const continuitySeveritySchema = z.enum([
  "low",
  "medium",
  "high",
  "critical",
]);
export const continuityCategoryKeySchema = z.enum([
  "character_appearance",
  "clothing",
  "accessories",
  "environment",
  "lighting",
  "shot_continuity",
]);

export const continuityObservationSchema = z.object({
  attribute: z.string().trim().min(1),
  reference_value: z.string().trim().min(1),
  observed_value: z.string().trim().min(1),
  status: continuityCategoryStatusSchema,
  severity: continuitySeveritySchema.optional(),
  explanation: z.string().trim().min(1),
  evidence: z.string().trim().min(1),
  confidence_estimate: z.number().min(0).max(1),
});

export const continuityModelObservationSchema = z.object({
  attribute: z.string().trim().min(1),
  reference_value: z.string().trim().min(1),
  observed_value: z.string().trim().min(1),
  status: continuityCategoryStatusSchema,
  severity: z.enum(["none", "low", "medium", "high", "critical"]).optional(),
  explanation: z.string().trim().min(1),
  evidence: z.string().trim().min(1),
  confidence_estimate: z.number().min(0).max(1),
});

export const continuityCategoryResultSchema = z.object({
  status: continuityCategoryStatusSchema,
  observations: z.array(continuityObservationSchema).min(1),
});

export const continuityIssueSchema = z.object({
  id: z.string().trim().min(1),
  category: continuityCategoryKeySchema,
  attribute: z.string().trim().min(1),
  reference_value: z.string().trim().min(1),
  observed_value: z.string().trim().min(1),
  severity: continuitySeveritySchema,
  evidence: z.string().trim().min(1),
  confidence: z.number().min(0).max(1),
});

export const continuityRecommendationSchema = z.object({
  issue_id: z.string().trim().min(1),
  title: z.string().trim().min(1),
  description: z.string().trim().min(1),
  correction_instruction: z.string().trim().min(1),
});

export const continuityAnalysisResultSchema = z.object({
  overall_status: continuityOverallStatusSchema,
  summary: z.string().trim().min(1),
  metrics: z.object({
    consistent_count: z.number().int().nonnegative(),
    issue_count: z.number().int().nonnegative(),
    not_assessable_count: z.number().int().nonnegative(),
  }),
  categories: z.object({
    character_appearance: continuityCategoryResultSchema,
    clothing: continuityCategoryResultSchema,
    accessories: continuityCategoryResultSchema,
    environment: continuityCategoryResultSchema,
    lighting: continuityCategoryResultSchema,
    shot_continuity: continuityCategoryResultSchema,
  }),
  issues: z.array(continuityIssueSchema),
  not_assessable: z.array(z.string().trim().min(1)),
  recommendations: z.array(continuityRecommendationSchema),
  correction_only_prompt: z.string().trim().default(""),
  corrected_image_prompt: z.string().trim().min(1),
  analysis_limitations: z.array(z.string().trim().min(1)),
});

export const continuityModelResponseSchema = continuityAnalysisResultSchema
  .omit({
    metrics: true,
    categories: true,
  })
  .extend({
    correction_only_prompt: z.string().trim().min(1),
    categories: z.object({
      character_appearance: z.object({
        status: continuityCategoryStatusSchema,
        observations: z.array(continuityModelObservationSchema).min(1),
      }),
      clothing: z.object({
        status: continuityCategoryStatusSchema,
        observations: z.array(continuityModelObservationSchema).min(1),
      }),
      accessories: z.object({
        status: continuityCategoryStatusSchema,
        observations: z.array(continuityModelObservationSchema).min(1),
      }),
      environment: z.object({
        status: continuityCategoryStatusSchema,
        observations: z.array(continuityModelObservationSchema).min(1),
      }),
      lighting: z.object({
        status: continuityCategoryStatusSchema,
        observations: z.array(continuityModelObservationSchema).min(1),
      }),
      shot_continuity: z.object({
        status: continuityCategoryStatusSchema,
        observations: z.array(continuityModelObservationSchema).min(1),
      }),
    }),
  });

const continuityCategoryGeminiSchema: Schema = {
  type: Type.OBJECT,
  required: ["status", "observations"],
  propertyOrdering: ["status", "observations"],
  properties: {
    status: {
      type: Type.STRING,
      format: "enum",
      enum: ["consistent", "mismatch", "not_assessable"],
    },
    observations: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: [
          "attribute",
          "reference_value",
          "observed_value",
          "status",
          "severity",
          "explanation",
          "evidence",
          "confidence_estimate",
        ],
        propertyOrdering: [
          "attribute",
          "reference_value",
          "observed_value",
          "status",
          "severity",
          "explanation",
          "evidence",
          "confidence_estimate",
        ],
        properties: {
          attribute: { type: Type.STRING },
          reference_value: { type: Type.STRING },
          observed_value: { type: Type.STRING },
          status: {
            type: Type.STRING,
            format: "enum",
            enum: ["consistent", "mismatch", "not_assessable"],
          },
          severity: {
            type: Type.STRING,
            format: "enum",
            enum: ["none", "low", "medium", "high", "critical"],
          },
          explanation: { type: Type.STRING },
          evidence: { type: Type.STRING },
          confidence_estimate: { type: Type.NUMBER },
        },
      },
    },
  },
};

export const continuityGeminiResponseSchema: Schema = {
  type: Type.OBJECT,
  description:
    "Structured multimodal film continuity audit comparing a generated frame against canonical character, environment, and storyboard references.",
  required: [
    "overall_status",
    "summary",
    "categories",
    "issues",
    "not_assessable",
    "recommendations",
    "correction_only_prompt",
    "corrected_image_prompt",
    "analysis_limitations",
  ],
  propertyOrdering: [
    "overall_status",
    "summary",
    "categories",
    "issues",
    "not_assessable",
    "recommendations",
    "correction_only_prompt",
    "corrected_image_prompt",
    "analysis_limitations",
  ],
  properties: {
    overall_status: {
      type: Type.STRING,
      format: "enum",
      enum: ["pass", "warning", "fail"],
    },
    summary: { type: Type.STRING },
    categories: {
      type: Type.OBJECT,
      required: [
        "character_appearance",
        "clothing",
        "accessories",
        "environment",
        "lighting",
        "shot_continuity",
      ],
      propertyOrdering: [
        "character_appearance",
        "clothing",
        "accessories",
        "environment",
        "lighting",
        "shot_continuity",
      ],
      properties: {
        character_appearance: continuityCategoryGeminiSchema,
        clothing: continuityCategoryGeminiSchema,
        accessories: continuityCategoryGeminiSchema,
        environment: continuityCategoryGeminiSchema,
        lighting: continuityCategoryGeminiSchema,
        shot_continuity: continuityCategoryGeminiSchema,
      },
    },
    issues: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: [
          "id",
          "category",
          "attribute",
          "reference_value",
          "observed_value",
          "severity",
          "evidence",
          "confidence",
        ],
        propertyOrdering: [
          "id",
          "category",
          "attribute",
          "reference_value",
          "observed_value",
          "severity",
          "evidence",
          "confidence",
        ],
        properties: {
          id: { type: Type.STRING },
          category: {
            type: Type.STRING,
            format: "enum",
            enum: [
              "character_appearance",
              "clothing",
              "accessories",
              "environment",
              "lighting",
              "shot_continuity",
            ],
          },
          attribute: { type: Type.STRING },
          reference_value: { type: Type.STRING },
          observed_value: { type: Type.STRING },
          severity: {
            type: Type.STRING,
            format: "enum",
            enum: ["low", "medium", "high", "critical"],
          },
          evidence: { type: Type.STRING },
          confidence: { type: Type.NUMBER },
        },
      },
    },
    not_assessable: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    recommendations: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: [
          "issue_id",
          "title",
          "description",
          "correction_instruction",
        ],
        propertyOrdering: [
          "issue_id",
          "title",
          "description",
          "correction_instruction",
        ],
        properties: {
          issue_id: { type: Type.STRING },
          title: { type: Type.STRING },
          description: { type: Type.STRING },
          correction_instruction: { type: Type.STRING },
        },
      },
    },
    correction_only_prompt: { type: Type.STRING },
    corrected_image_prompt: { type: Type.STRING },
    analysis_limitations: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
  },
};

export const continuityReportRecordSchema = z.object({
  id: z.string().trim().min(1),
  projectId: z.string().trim().min(1),
  projectName: z.string().trim().optional(),
  characterId: z.string().trim().min(1),
  characterName: z.string().trim().min(1),
  sceneId: z.string().trim().min(1),
  sceneNumber: z.number().int().positive().optional(),
  sceneTitle: z.string().trim().min(1),
  shotId: z.string().trim().min(1),
  shotNumber: z.number().int().positive(),
  canonicalReferenceImageId: z.string().trim().optional(),
  canonicalReferenceImageUrl: z.string().trim().optional(),
  environmentReferenceImageId: z.string().trim().optional(),
  environmentReferenceImageUrl: z.string().trim().optional(),
  generatedFrameImageId: z.string().trim().min(1),
  generatedFrameImageUrl: z.string().trim().min(1),
  analysis: continuityAnalysisResultSchema,
  model: z.string().trim().min(1),
  createdAt: z.string().trim().min(1),
});

export const analyzeContinuityJsonRequestSchema = z.object({
  projectId: z.string().trim().min(1).optional(),
  characterId: z.string().trim().min(1, "characterId is required."),
  sceneId: z.string().trim().min(1, "sceneId is required."),
  shotId: z.string().trim().min(1, "shotId is required."),
  generatedFrameImageId: z
    .string()
    .trim()
    .min(1, "generatedFrameImageId is required."),
  environmentImageId: z.string().trim().min(1).optional(),
});

export const projectStateSchema = z.object({
  id: z.string().trim().min(1),
  screenplay: z.string(),
  analysis: screenplayAnalysisSchema.nullable(),
  stats: z
    .object({
      characterCount: z.number().int().nonnegative(),
      locationCount: z.number().int().nonnegative(),
      sceneCount: z.number().int().nonnegative(),
      shotCount: z.number().int().nonnegative(),
    })
    .nullable(),
  model: z.string().nullable(),
  characters: z.array(characterProfileRecordSchema),
  visualStyle: projectVisualStyleSchema.default({ ...DEFAULT_VISUAL_STYLE }),
  environments: z.array(environmentProfileSchema).default([]),
  storyboards: z.record(z.string(), storyboardSceneSchema).default({}),
  continuityReports: z.array(continuityReportRecordSchema).default([]),
  updatedAt: z.string().trim().min(1),
});
