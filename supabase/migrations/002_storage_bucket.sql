-- FrameForge AI — Supabase Storage Bucket Configuration
-- 002_storage_bucket.sql
-- Creates a PRIVATE bucket for uploaded character portraits, environment plates,
-- and Continuity Guardian frames. Assets are served exclusively via Next.js
-- server route GET /api/uploads/[id] using server-side service credentials.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'frameforge-assets',
  'frameforge-assets',
  false,
  8388608,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Ensure public/anonymous clients cannot read, list, upload, or delete bucket objects directly.
-- Supabase service_role bypasses RLS automatically inside trusted Route Handlers.
DROP POLICY IF EXISTS "Deny public access to frameforge-assets" ON storage.objects;
CREATE POLICY "Deny public access to frameforge-assets"
  ON storage.objects
  FOR ALL
  TO anon, authenticated
  USING (bucket_id <> 'frameforge-assets')
  WITH CHECK (bucket_id <> 'frameforge-assets');
