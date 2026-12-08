-- FrameForge AI — Milestone Production Storage Migration
-- 001_initial_schema.sql
-- Normalized PostgreSQL schema matching ProjectState, CharacterProfile,
-- EnvironmentProfile, StoryboardScene, StoryboardShot, ContinuityReportRecord,
-- and StoredImageRecord without changing the existing application data model.

-- 1. Projects
CREATE TABLE IF NOT EXISTS public.projects (
  id TEXT PRIMARY KEY,
  title TEXT,
  logline TEXT,
  screenplay TEXT NOT NULL DEFAULT '',
  analysis_json JSONB,
  stats_json JSONB,
  model TEXT,
  visual_style_json JSONB NOT NULL DEFAULT '{
    "stylePreset": "Cinematic realism",
    "aspectRatio": "16:9",
    "colorPalette": "Naturalistic filmic contrast",
    "lightingStyle": "Motivated natural illumination",
    "cameraLook": "35mm cinema prime lens, shallow depth of field, subtle film grain"
  }'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Image Asset Metadata (binary bytes stored in private Supabase Storage bucket)
CREATE TABLE IF NOT EXISTS public.image_assets (
  id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9_-]{8,64}$'),
  project_id TEXT REFERENCES public.projects(id) ON DELETE SET NULL,
  bucket_id TEXT NOT NULL DEFAULT 'frameforge-assets',
  storage_path TEXT NOT NULL UNIQUE,
  mime_type TEXT NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
  size_bytes BIGINT NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 8388608),
  original_name TEXT NOT NULL DEFAULT 'reference-image',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Characters
CREATE TABLE IF NOT EXISTS public.characters (
  project_id TEXT NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  name TEXT NOT NULL,
  screenplay_identity_json JSONB NOT NULL,
  visual_identity_json JSONB NOT NULL,
  reconciliation_json JSONB,
  reference_image_id TEXT,
  reference_image_url TEXT,
  status TEXT NOT NULL CHECK (status IN ('pending', 'analyzed', 'confirmed')),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (project_id, id)
);

-- 4. Environments
CREATE TABLE IF NOT EXISTS public.environments (
  project_id TEXT NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  location_name TEXT NOT NULL,
  interior_or_exterior TEXT NOT NULL CHECK (interior_or_exterior IN ('INT', 'EXT', 'INT/EXT', 'Not specified')),
  time_of_day TEXT NOT NULL,
  architectural_characteristics TEXT NOT NULL,
  background_elements TEXT NOT NULL,
  lighting TEXT NOT NULL,
  color_palette TEXT NOT NULL,
  important_props_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  reference_image_id TEXT,
  reference_image_url TEXT,
  notes TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (project_id, id)
);

-- 5. Storyboard Scenes
CREATE TABLE IF NOT EXISTS public.storyboard_scenes (
  id TEXT NOT NULL,
  project_id TEXT NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  scene_id TEXT NOT NULL,
  scene_number INTEGER NOT NULL CHECK (scene_number > 0),
  scene_title TEXT NOT NULL,
  scene_overview TEXT NOT NULL,
  environment_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'generated', 'edited')),
  model TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (project_id, scene_id)
);

-- 6. Storyboard Shots
CREATE TABLE IF NOT EXISTS public.storyboard_shots (
  id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  scene_id TEXT NOT NULL,
  shot_number INTEGER NOT NULL CHECK (shot_number > 0),
  shot_type TEXT NOT NULL,
  camera_angle TEXT NOT NULL,
  camera_movement TEXT NOT NULL,
  lens_suggestion TEXT NOT NULL,
  composition TEXT NOT NULL,
  shot_purpose TEXT NOT NULL,
  characters_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  character_actions TEXT NOT NULL,
  dialogue TEXT NOT NULL,
  sound_design TEXT NOT NULL,
  start_frame_json JSONB NOT NULL,
  end_frame_json JSONB NOT NULL,
  image_prompt TEXT NOT NULL,
  video_prompt TEXT NOT NULL,
  continuity_notes_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  user_edited BOOLEAN NOT NULL DEFAULT FALSE,
  PRIMARY KEY (project_id, scene_id, id),
  FOREIGN KEY (project_id, scene_id)
    REFERENCES public.storyboard_scenes(project_id, scene_id)
    ON DELETE CASCADE
);

-- 7. Continuity Audit Reports (append-only historical log per audit)
CREATE TABLE IF NOT EXISTS public.continuity_reports (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  project_name TEXT,
  character_id TEXT NOT NULL,
  character_name TEXT NOT NULL,
  scene_id TEXT NOT NULL,
  scene_number INTEGER,
  scene_title TEXT NOT NULL,
  shot_id TEXT NOT NULL,
  shot_number INTEGER NOT NULL CHECK (shot_number > 0),
  canonical_reference_image_id TEXT,
  canonical_reference_image_url TEXT,
  environment_reference_image_id TEXT,
  environment_reference_image_url TEXT,
  generated_frame_image_id TEXT NOT NULL,
  generated_frame_image_url TEXT NOT NULL,
  analysis_json JSONB NOT NULL,
  model TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes for common read & reference-check paths
CREATE INDEX IF NOT EXISTS idx_characters_project_sort
  ON public.characters (project_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_environments_project_sort
  ON public.environments (project_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_storyboard_scenes_project_num
  ON public.storyboard_scenes (project_id, scene_number);
CREATE INDEX IF NOT EXISTS idx_storyboard_shots_scene_num
  ON public.storyboard_shots (project_id, scene_id, shot_number);
CREATE INDEX IF NOT EXISTS idx_continuity_reports_project_created
  ON public.continuity_reports (project_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_continuity_reports_image_refs
  ON public.continuity_reports (
    generated_frame_image_id,
    canonical_reference_image_id,
    environment_reference_image_id
  );

-- Database-level guard: refuse deleting any image asset still referenced by
-- historical continuity reports or active character / environment profiles.
CREATE OR REPLACE FUNCTION public.prevent_referenced_image_delete()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.continuity_reports r
    WHERE r.generated_frame_image_id = OLD.id
       OR r.canonical_reference_image_id = OLD.id
       OR r.environment_reference_image_id = OLD.id
  ) THEN
    RAISE EXCEPTION 'Cannot delete image asset % while referenced by historical continuity_reports.', OLD.id
      USING ERRCODE = '23001';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.characters c WHERE c.reference_image_id = OLD.id
  ) THEN
    RAISE EXCEPTION 'Cannot delete image asset % while referenced by characters.', OLD.id
      USING ERRCODE = '23001';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.environments e WHERE e.reference_image_id = OLD.id
  ) THEN
    RAISE EXCEPTION 'Cannot delete image asset % while referenced by environments.', OLD.id
      USING ERRCODE = '23001';
  END IF;

  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_referenced_image_delete ON public.image_assets;
CREATE TRIGGER trg_prevent_referenced_image_delete
  BEFORE DELETE ON public.image_assets
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_referenced_image_delete();

-- Transactional snapshot persistence RPC used by SupabaseStorageAdapter.saveProject()
CREATE OR REPLACE FUNCTION public.save_frameforge_project(p_project JSONB)
RETURNS TIMESTAMPTZ
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_project_id TEXT := p_project->>'id';
  v_updated_at TIMESTAMPTZ := COALESCE((p_project->>'updatedAt')::timestamptz, now());
  v_char_ids TEXT[];
  v_env_ids TEXT[];
  v_scene_ids TEXT[];
  v_scene_rec RECORD;
  v_shot_ids TEXT[];
BEGIN
  IF v_project_id IS NULL OR length(trim(v_project_id)) = 0 THEN
    RAISE EXCEPTION 'Project id is required in save_frameforge_project.' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.projects (
    id, title, logline, screenplay, analysis_json, stats_json, model, visual_style_json, updated_at
  )
  VALUES (
    v_project_id,
    p_project->'analysis'->>'title',
    p_project->'analysis'->>'logline',
    COALESCE(p_project->>'screenplay', ''),
    CASE WHEN p_project->'analysis' IS NULL OR jsonb_typeof(p_project->'analysis') = 'null' THEN NULL ELSE p_project->'analysis' END,
    CASE WHEN p_project->'stats' IS NULL OR jsonb_typeof(p_project->'stats') = 'null' THEN NULL ELSE p_project->'stats' END,
    NULLIF(p_project->>'model', ''),
    COALESCE(p_project->'visualStyle', '{}'::jsonb),
    v_updated_at
  )
  ON CONFLICT (id) DO UPDATE SET
    title = EXCLUDED.title,
    logline = EXCLUDED.logline,
    screenplay = EXCLUDED.screenplay,
    analysis_json = EXCLUDED.analysis_json,
    stats_json = EXCLUDED.stats_json,
    model = EXCLUDED.model,
    visual_style_json = EXCLUDED.visual_style_json,
    updated_at = EXCLUDED.updated_at;

  -- Sync characters
  SELECT COALESCE(array_agg(elem->>'id'), ARRAY[]::TEXT[])
  INTO v_char_ids
  FROM jsonb_array_elements(COALESCE(p_project->'characters', '[]'::jsonb)) elem;

  DELETE FROM public.characters
  WHERE project_id = v_project_id
    AND NOT (id = ANY(v_char_ids));

  INSERT INTO public.characters (
    project_id, id, name, screenplay_identity_json, visual_identity_json,
    reconciliation_json, reference_image_id, reference_image_url, status, sort_order, created_at, updated_at
  )
  SELECT
    v_project_id,
    elem->>'id',
    elem->>'name',
    elem->'screenplayIdentity',
    elem->'visualIdentity',
    CASE WHEN elem->'reconciliation' IS NULL OR jsonb_typeof(elem->'reconciliation') = 'null' THEN NULL ELSE elem->'reconciliation' END,
    NULLIF(elem->>'referenceImageId', ''),
    NULLIF(elem->>'referenceImageUrl', ''),
    elem->>'status',
    (ord - 1)::INTEGER,
    COALESCE((elem->>'createdAt')::timestamptz, now()),
    COALESCE((elem->>'updatedAt')::timestamptz, now())
  FROM jsonb_array_elements(COALESCE(p_project->'characters', '[]'::jsonb)) WITH ORDINALITY AS t(elem, ord)
  ON CONFLICT (project_id, id) DO UPDATE SET
    name = EXCLUDED.name,
    screenplay_identity_json = EXCLUDED.screenplay_identity_json,
    visual_identity_json = EXCLUDED.visual_identity_json,
    reconciliation_json = EXCLUDED.reconciliation_json,
    reference_image_id = EXCLUDED.reference_image_id,
    reference_image_url = EXCLUDED.reference_image_url,
    status = EXCLUDED.status,
    sort_order = EXCLUDED.sort_order,
    updated_at = EXCLUDED.updated_at;

  -- Sync environments
  SELECT COALESCE(array_agg(elem->>'id'), ARRAY[]::TEXT[])
  INTO v_env_ids
  FROM jsonb_array_elements(COALESCE(p_project->'environments', '[]'::jsonb)) elem;

  DELETE FROM public.environments
  WHERE project_id = v_project_id
    AND NOT (id = ANY(v_env_ids));

  INSERT INTO public.environments (
    project_id, id, location_name, interior_or_exterior, time_of_day,
    architectural_characteristics, background_elements, lighting, color_palette,
    important_props_json, reference_image_id, reference_image_url, notes, sort_order, updated_at
  )
  SELECT
    v_project_id,
    elem->>'id',
    elem->>'locationName',
    elem->>'interiorOrExterior',
    elem->>'timeOfDay',
    elem->>'architecturalCharacteristics',
    elem->>'backgroundElements',
    elem->>'lighting',
    elem->>'colorPalette',
    COALESCE(elem->'importantProps', '[]'::jsonb),
    NULLIF(elem->>'referenceImageId', ''),
    NULLIF(elem->>'referenceImageUrl', ''),
    NULLIF(elem->>'notes', ''),
    (ord - 1)::INTEGER,
    COALESCE((elem->>'updatedAt')::timestamptz, now())
  FROM jsonb_array_elements(COALESCE(p_project->'environments', '[]'::jsonb)) WITH ORDINALITY AS t(elem, ord)
  ON CONFLICT (project_id, id) DO UPDATE SET
    location_name = EXCLUDED.location_name,
    interior_or_exterior = EXCLUDED.interior_or_exterior,
    time_of_day = EXCLUDED.time_of_day,
    architectural_characteristics = EXCLUDED.architectural_characteristics,
    background_elements = EXCLUDED.background_elements,
    lighting = EXCLUDED.lighting,
    color_palette = EXCLUDED.color_palette,
    important_props_json = EXCLUDED.important_props_json,
    reference_image_id = EXCLUDED.reference_image_id,
    reference_image_url = EXCLUDED.reference_image_url,
    notes = EXCLUDED.notes,
    sort_order = EXCLUDED.sort_order,
    updated_at = EXCLUDED.updated_at;

  -- Sync storyboard scenes & shots
  SELECT COALESCE(array_agg(key), ARRAY[]::TEXT[])
  INTO v_scene_ids
  FROM jsonb_each(COALESCE(p_project->'storyboards', '{}'::jsonb));

  DELETE FROM public.storyboard_scenes
  WHERE project_id = v_project_id
    AND NOT (scene_id = ANY(v_scene_ids));

  FOR v_scene_rec IN
    SELECT key AS scene_key, value AS sb
    FROM jsonb_each(COALESCE(p_project->'storyboards', '{}'::jsonb))
  LOOP
    INSERT INTO public.storyboard_scenes (
      id, project_id, scene_id, scene_number, scene_title, scene_overview,
      environment_id, status, model, created_at, updated_at
    )
    VALUES (
      v_scene_rec.sb->>'id',
      v_project_id,
      COALESCE(NULLIF(v_scene_rec.sb->>'sceneId', ''), v_scene_rec.scene_key),
      (v_scene_rec.sb->>'sceneNumber')::INTEGER,
      v_scene_rec.sb->>'sceneTitle',
      v_scene_rec.sb->>'sceneOverview',
      v_scene_rec.sb->>'environmentId',
      v_scene_rec.sb->>'status',
      NULLIF(v_scene_rec.sb->>'model', ''),
      COALESCE((v_scene_rec.sb->>'createdAt')::timestamptz, now()),
      COALESCE((v_scene_rec.sb->>'updatedAt')::timestamptz, now())
    )
    ON CONFLICT (project_id, scene_id) DO UPDATE SET
      id = EXCLUDED.id,
      scene_number = EXCLUDED.scene_number,
      scene_title = EXCLUDED.scene_title,
      scene_overview = EXCLUDED.scene_overview,
      environment_id = EXCLUDED.environment_id,
      status = EXCLUDED.status,
      model = EXCLUDED.model,
      updated_at = EXCLUDED.updated_at;

    SELECT COALESCE(array_agg(s->>'id'), ARRAY[]::TEXT[])
    INTO v_shot_ids
    FROM jsonb_array_elements(COALESCE(v_scene_rec.sb->'shots', '[]'::jsonb)) s;

    DELETE FROM public.storyboard_shots
    WHERE project_id = v_project_id
      AND scene_id = COALESCE(NULLIF(v_scene_rec.sb->>'sceneId', ''), v_scene_rec.scene_key)
      AND NOT (id = ANY(v_shot_ids));

    INSERT INTO public.storyboard_shots (
      id, project_id, scene_id, shot_number, shot_type, camera_angle, camera_movement,
      lens_suggestion, composition, shot_purpose, characters_json, character_actions,
      dialogue, sound_design, start_frame_json, end_frame_json, image_prompt,
      video_prompt, continuity_notes_json, user_edited
    )
    SELECT
      s->>'id',
      v_project_id,
      COALESCE(NULLIF(v_scene_rec.sb->>'sceneId', ''), v_scene_rec.scene_key),
      (s->>'shotNumber')::INTEGER,
      s->>'shotType',
      s->>'cameraAngle',
      s->>'cameraMovement',
      s->>'lensSuggestion',
      s->>'composition',
      s->>'shotPurpose',
      COALESCE(s->'characters', '[]'::jsonb),
      s->>'characterActions',
      s->>'dialogue',
      s->>'soundDesign',
      s->'startFrame',
      s->'endFrame',
      s->>'imagePrompt',
      s->>'videoPrompt',
      COALESCE(s->'continuityNotes', '[]'::jsonb),
      COALESCE((s->>'userEdited')::BOOLEAN, FALSE)
    FROM jsonb_array_elements(COALESCE(v_scene_rec.sb->'shots', '[]'::jsonb)) s
    ON CONFLICT (project_id, scene_id, id) DO UPDATE SET
      shot_number = EXCLUDED.shot_number,
      shot_type = EXCLUDED.shot_type,
      camera_angle = EXCLUDED.camera_angle,
      camera_movement = EXCLUDED.camera_movement,
      lens_suggestion = EXCLUDED.lens_suggestion,
      composition = EXCLUDED.composition,
      shot_purpose = EXCLUDED.shot_purpose,
      characters_json = EXCLUDED.characters_json,
      character_actions = EXCLUDED.character_actions,
      dialogue = EXCLUDED.dialogue,
      sound_design = EXCLUDED.sound_design,
      start_frame_json = EXCLUDED.start_frame_json,
      end_frame_json = EXCLUDED.end_frame_json,
      image_prompt = EXCLUDED.image_prompt,
      video_prompt = EXCLUDED.video_prompt,
      continuity_notes_json = EXCLUDED.continuity_notes_json,
      user_edited = EXCLUDED.user_edited;
  END LOOP;

  -- Preserve historical audit reports (upsert without deleting existing audits)
  INSERT INTO public.continuity_reports (
    id, project_id, project_name, character_id, character_name, scene_id,
    scene_number, scene_title, shot_id, shot_number,
    canonical_reference_image_id, canonical_reference_image_url,
    environment_reference_image_id, environment_reference_image_url,
    generated_frame_image_id, generated_frame_image_url,
    analysis_json, model, created_at
  )
  SELECT
    r->>'id',
    v_project_id,
    NULLIF(r->>'projectName', ''),
    r->>'characterId',
    r->>'characterName',
    r->>'sceneId',
    CASE WHEN r->>'sceneNumber' IS NOT NULL AND r->>'sceneNumber' <> '' THEN (r->>'sceneNumber')::INTEGER ELSE NULL END,
    r->>'sceneTitle',
    r->>'shotId',
    (r->>'shotNumber')::INTEGER,
    NULLIF(r->>'canonicalReferenceImageId', ''),
    NULLIF(r->>'canonicalReferenceImageUrl', ''),
    NULLIF(r->>'environmentReferenceImageId', ''),
    NULLIF(r->>'environmentReferenceImageUrl', ''),
    r->>'generatedFrameImageId',
    r->>'generatedFrameImageUrl',
    r->'analysis',
    r->>'model',
    COALESCE((r->>'createdAt')::timestamptz, now())
  FROM jsonb_array_elements(COALESCE(p_project->'continuityReports', '[]'::jsonb)) r
  ON CONFLICT (id) DO NOTHING;

  RETURN v_updated_at;
END;
$$;

-- Security: Enable Row Level Security across all application tables.
-- No public/anon policies are created; Next.js server routes interact
-- exclusively via the server-side SUPABASE_SERVICE_ROLE_KEY.
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.image_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.characters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.environments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.storyboard_scenes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.storyboard_shots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.continuity_reports ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON FUNCTION public.save_frameforge_project(JSONB) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_frameforge_project(JSONB) TO service_role;
