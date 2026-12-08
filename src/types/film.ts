export interface VisualAttributes {
  hair: string;
  clothing: string;
  accessories: string[];
}

export interface ScreenplayCharacter {
  name: string;
  description: string;
  age?: string;
  personality?: string;
  role?: string;
  relationships?: string[];
  visual_attributes: VisualAttributes;
}

export interface ShotBreakdown {
  shot_number: number;
  shot_type: string;
  camera_angle: string;
  camera_movement: string;
  action: string;
  start_frame: string;
  end_frame: string;
}

export interface SceneBreakdown {
  scene_number: number;
  location: string;
  time: string;
  summary: string;
  shots: ShotBreakdown[];
}

export interface ScreenplayAnalysis {
  title: string;
  logline: string;
  characters: ScreenplayCharacter[];
  locations: string[];
  scenes: SceneBreakdown[];
}

export interface AnalysisSummaryStats {
  characterCount: number;
  locationCount: number;
  sceneCount: number;
  shotCount: number;
}

export type CharacterStatus = "pending" | "analyzed" | "confirmed";

export interface ClothingItem {
  item: string;
  color: string;
  material: string;
  details: string;
}

export interface AccessoryItem {
  item: string;
  color: string;
  details: string;
}

export interface CharacterScreenplayIdentity {
  description: string;
  age?: string;
  personality?: string;
  role?: string;
  relationships: string[];
  scenes: number[];
  visualAttributesFromScript: VisualAttributes;
}

export interface CharacterVisualIdentity {
  faceDescription: string;
  hairStyle: string;
  hairColor: string;
  eyeDescription: string;
  skinAppearance: string;
  clothing: ClothingItem[];
  accessories: AccessoryItem[];
  bodySilhouette: string;
  distinctiveFeatures: string[];
  overallDescription: string;
  confidenceNotes: string[];
}

export interface GeminiVisionReferenceAnalysis {
  face_description: string;
  hair_style: string;
  hair_color: string;
  eye_description: string;
  skin_appearance: string;
  clothing: ClothingItem[];
  accessories: AccessoryItem[];
  body_silhouette: string;
  distinctive_features: string[];
  overall_visual_description: string;
  confidence_notes: string[];
}

export type ReconciliationCategory =
  | "match"
  | "consistent"
  | "additional_detail"
  | "missing_in_script"
  | "missing_in_reference"
  | "difference";

export interface ReconciliationItem {
  attribute: string;
  category: ReconciliationCategory;
  screenplayValue: string;
  referenceValue: string;
  note: string;
}

export interface CharacterReconciliationReport {
  summary: string;
  items: ReconciliationItem[];
  generatedAt: string;
}

export interface CharacterProfile {
  id: string;
  name: string;
  screenplayIdentity: CharacterScreenplayIdentity;
  visualIdentity: CharacterVisualIdentity;
  reconciliation?: CharacterReconciliationReport;
  referenceImageId?: string;
  referenceImageUrl?: string;
  status: CharacterStatus;
  createdAt: string;
  updatedAt: string;
}

// ============================================================================
// Milestone 3: Storyboard, Environment & Visual Style Types
// ============================================================================

export interface ProjectVisualStyle {
  stylePreset: string;
  aspectRatio: string;
  colorPalette: string;
  lightingStyle: string;
  cameraLook: string;
}

export interface EnvironmentProfile {
  id: string;
  locationName: string;
  interiorOrExterior: "INT" | "EXT" | "INT/EXT" | "Not specified";
  timeOfDay: string;
  architecturalCharacteristics: string;
  backgroundElements: string;
  lighting: string;
  colorPalette: string;
  importantProps: string[];
  referenceImageId?: string;
  referenceImageUrl?: string;
  notes?: string;
  updatedAt: string;
}

export interface FrameDescription {
  description: string;
  composition: string;
  characterPositions: string;
  environmentDetails: string;
  lighting: string;
}

export interface StoryboardShot {
  id: string;
  sceneId: string;
  shotNumber: number;
  shotType: string;
  cameraAngle: string;
  cameraMovement: string;
  lensSuggestion: string;
  composition: string;
  shotPurpose: string;
  characters: string[];
  characterActions: string;
  dialogue: string;
  soundDesign: string;
  startFrame: FrameDescription;
  endFrame: FrameDescription;
  imagePrompt: string;
  videoPrompt: string;
  continuityNotes: string[];
  userEdited?: boolean;
}

export type StoryboardSceneStatus = "pending" | "generated" | "edited";

export interface StoryboardScene {
  id: string;
  projectId: string;
  sceneId: string;
  sceneNumber: number;
  sceneTitle: string;
  sceneOverview: string;
  environmentId: string;
  shots: StoryboardShot[];
  status: StoryboardSceneStatus;
  model?: string;
  createdAt: string;
  updatedAt: string;
}

// ============================================================================
// Milestone 4: Continuity Guardian Types
// ============================================================================

export type ContinuityOverallStatus = "pass" | "warning" | "fail";
export type ContinuityCategoryStatus =
  | "consistent"
  | "mismatch"
  | "not_assessable";
export type ContinuitySeverity = "low" | "medium" | "high" | "critical";
export type ContinuityCategoryKey =
  | "character_appearance"
  | "clothing"
  | "accessories"
  | "environment"
  | "lighting"
  | "shot_continuity";

export interface ContinuityObservation {
  attribute: string;
  reference_value: string;
  observed_value: string;
  status: ContinuityCategoryStatus;
  severity?: ContinuitySeverity;
  explanation: string;
  evidence: string;
  confidence_estimate: number;
}

export interface ContinuityCategoryResult {
  status: ContinuityCategoryStatus;
  observations: ContinuityObservation[];
}

export interface ContinuityIssue {
  id: string;
  category: ContinuityCategoryKey;
  attribute: string;
  reference_value: string;
  observed_value: string;
  severity: ContinuitySeverity;
  evidence: string;
  confidence: number;
}

export interface ContinuityRecommendation {
  issue_id: string;
  title: string;
  description: string;
  correction_instruction: string;
}

export interface ContinuityAnalysisResult {
  overall_status: ContinuityOverallStatus;
  summary: string;
  metrics: {
    consistent_count: number;
    issue_count: number;
    not_assessable_count: number;
  };
  categories: Record<ContinuityCategoryKey, ContinuityCategoryResult>;
  issues: ContinuityIssue[];
  not_assessable: string[];
  recommendations: ContinuityRecommendation[];
  correction_only_prompt: string;
  corrected_image_prompt: string;
  analysis_limitations: string[];
}

export interface ContinuityReportRecord {
  id: string;
  projectId: string;
  projectName?: string;
  characterId: string;
  characterName: string;
  sceneId: string;
  sceneNumber?: number;
  sceneTitle: string;
  shotId: string;
  shotNumber: number;
  canonicalReferenceImageId?: string;
  canonicalReferenceImageUrl?: string;
  environmentReferenceImageId?: string;
  environmentReferenceImageUrl?: string;
  generatedFrameImageId: string;
  generatedFrameImageUrl: string;
  analysis: ContinuityAnalysisResult;
  model: string;
  createdAt: string;
}

export interface StorageStatusInfo {
  provider: "local-filesystem" | "tmp-ephemeral" | "supabase";
  persistentAcrossRestarts: boolean;
  note: string;
}

export interface ProjectState {
  id: string;
  screenplay: string;
  analysis: ScreenplayAnalysis | null;
  stats: AnalysisSummaryStats | null;
  model: string | null;
  characters: CharacterProfile[];
  visualStyle: ProjectVisualStyle;
  environments: EnvironmentProfile[];
  storyboards: Record<string, StoryboardScene>;
  continuityReports: ContinuityReportRecord[];
  updatedAt: string;
}

export interface AnalyzeContinuitySuccessResponse {
  report: ContinuityReportRecord;
  model: string;
}

export interface AnalyzeSuccessResponse {
  analysis: ScreenplayAnalysis;
  stats: AnalysisSummaryStats;
  model: string;
  characters: CharacterProfile[];
  environments: EnvironmentProfile[];
  storyboards: Record<string, StoryboardScene>;
}

export interface AnalyzeReferenceSuccessResponse {
  character: CharacterProfile;
  visualAnalysis: GeminiVisionReferenceAnalysis;
  reconciliation: CharacterReconciliationReport;
  model: string;
}

export interface GenerateStoryboardSuccessResponse {
  storyboard: StoryboardScene;
  model: string;
}

export interface RegenerateShotSuccessResponse {
  shot: StoryboardShot;
  storyboard: StoryboardScene;
  model: string;
}

export interface UploadImageSuccessResponse {
  imageId: string;
  imageUrl: string;
  mimeType: string;
  sizeBytes: number;
}

export interface AnalyzeErrorResponse {
  error: string;
  code:
    | "INVALID_JSON"
    | "VALIDATION_ERROR"
    | "MISSING_API_KEY"
    | "MISSING_MODEL"
    | "MODEL_NOT_FOUND"
    | "MODEL_UNAVAILABLE"
    | "RATE_LIMITED"
    | "INVALID_AI_RESPONSE"
    | "AI_SERVICE_ERROR"
    | "NOT_FOUND"
    | "UPLOAD_ERROR"
    | "CONFIRM_OVERWRITE";
  details?: string;
}
