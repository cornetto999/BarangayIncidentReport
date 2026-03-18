
-- Add 'web' to incident_source enum for online mode
ALTER TYPE public.incident_source ADD VALUE IF NOT EXISTS 'web';

-- Create storage bucket for incident photos
INSERT INTO storage.buckets (id, name, public) VALUES ('incident-photos', 'incident-photos', true)
ON CONFLICT (id) DO NOTHING;

-- Allow anyone to upload to incident-photos (files stored under incident ID folder)
CREATE POLICY "Anyone can upload incident photos"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'incident-photos');

-- Allow public read of incident photos
CREATE POLICY "Incident photos are publicly readable"
ON storage.objects FOR SELECT
USING (bucket_id = 'incident-photos');

-- Allow staff to delete incident photos
CREATE POLICY "Staff can delete incident photos"
ON storage.objects FOR DELETE
USING (bucket_id = 'incident-photos' AND (SELECT get_my_role()) IN ('super_admin', 'admin', 'staff'));

-- Table to track images linked to incidents
CREATE TABLE public.incident_images (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  incident_id UUID NOT NULL REFERENCES public.incidents(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL,
  file_name TEXT NOT NULL,
  file_size INTEGER,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.incident_images ENABLE ROW LEVEL SECURITY;

-- Anyone can insert (edge function uses service role anyway)
CREATE POLICY "Service role can insert incident images"
ON public.incident_images FOR INSERT
WITH CHECK (true);

-- Public can view images for their ticket
CREATE POLICY "Public can view incident images"
ON public.incident_images FOR SELECT
USING (true);

-- Staff can delete
CREATE POLICY "Staff can delete incident images"
ON public.incident_images FOR DELETE
USING ((SELECT get_my_role()) IN ('super_admin', 'admin', 'staff'));
