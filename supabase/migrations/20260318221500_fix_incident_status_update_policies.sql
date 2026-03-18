-- Allow admin to view/update incidents across barangays, and allow status history inserts.

-- Recreate incidents SELECT policy with explicit admin access.
DROP POLICY IF EXISTS "Staff can view incidents in their barangay" ON public.incidents;
CREATE POLICY "Staff can view incidents in their barangay"
  ON public.incidents
  FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.get_my_role() = 'admin'
    OR barangay_id = public.get_my_barangay_id()
    OR barangay_id IS NULL
  );

-- Recreate incidents UPDATE policy with explicit admin access.
DROP POLICY IF EXISTS "Staff can update incident status" ON public.incidents;
CREATE POLICY "Staff can update incident status"
  ON public.incidents
  FOR UPDATE
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.get_my_role() = 'admin'
    OR barangay_id = public.get_my_barangay_id()
    OR barangay_id IS NULL
  )
  WITH CHECK (
    public.is_super_admin()
    OR public.get_my_role() = 'admin'
    OR barangay_id = public.get_my_barangay_id()
    OR barangay_id IS NULL
  );

-- Missing insert policy: status history writes were failing silently in UI.
CREATE POLICY "Staff can insert status history"
  ON public.incident_status_history
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.incidents i
      WHERE i.id = incident_id
        AND (
          public.is_super_admin()
          OR public.get_my_role() = 'admin'
          OR i.barangay_id = public.get_my_barangay_id()
          OR i.barangay_id IS NULL
        )
    )
  );
