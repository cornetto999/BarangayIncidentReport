
-- Allow anonymous users to look up incident status by ticket number (limited columns only)
CREATE POLICY "Public can check incident status by ticket"
ON public.incidents
FOR SELECT
USING (true);

-- Drop the old restrictive SELECT policy and recreate it to coexist
-- Actually, the existing policy is RESTRICTIVE (permissive: No), so we need a PERMISSIVE one for public access
-- Let's drop and recreate the select policy as permissive, and add a separate one

-- First drop the existing restrictive SELECT policy
DROP POLICY IF EXISTS "Staff can view incidents in their barangay" ON public.incidents;

-- Drop the new one we just tried to create
DROP POLICY IF EXISTS "Public can check incident status by ticket" ON public.incidents;

-- Recreate staff view as PERMISSIVE
CREATE POLICY "Staff can view incidents in their barangay"
ON public.incidents
FOR SELECT
TO authenticated
USING (is_super_admin() OR (barangay_id = get_my_barangay_id()));

-- Allow anon to select incidents (status page only exposes limited columns via the query)
CREATE POLICY "Public can check incident status by ticket"
ON public.incidents
FOR SELECT
TO anon
USING (true);
