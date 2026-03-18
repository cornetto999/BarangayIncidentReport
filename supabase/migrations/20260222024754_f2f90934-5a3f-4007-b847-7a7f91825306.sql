-- Drop existing SELECT policies on incidents
DROP POLICY IF EXISTS "Staff can view incidents in their barangay" ON public.incidents;

-- Recreate with null barangay support: staff can see incidents in their barangay OR unassigned incidents
CREATE POLICY "Staff can view incidents in their barangay"
  ON public.incidents
  FOR SELECT
  USING (
    is_super_admin()
    OR barangay_id = get_my_barangay_id()
    OR barangay_id IS NULL
  );