-- ============================================================
-- BARANGAY INCIDENT MANAGEMENT SYSTEM — Full Schema Reference
-- This file is for documentation only. Actual migrations are
-- managed via the Lovable Cloud migration tool.
-- ============================================================

-- ======================== ENUMS =============================

CREATE TYPE public.ban_type AS ENUM ('phone', 'device', 'user');
CREATE TYPE public.incident_category AS ENUM ('flood', 'fire', 'medical', 'crime', 'infrastructure', 'environmental', 'utility', 'other');
CREATE TYPE public.incident_severity AS ENUM ('low', 'medium', 'high', 'critical');
CREATE TYPE public.incident_source AS ENUM ('web_free', 'sms', 'app', 'web');
CREATE TYPE public.incident_status AS ENUM ('submitted', 'under_review', 'verified', 'assigned', 'in_progress', 'resolved', 'closed', 'rejected');
CREATE TYPE public.rate_limit_action AS ENUM ('report', 'status');
CREATE TYPE public.sms_direction AS ENUM ('inbound', 'outbound');
CREATE TYPE public.staff_role AS ENUM ('super_admin', 'admin', 'staff', 'responder');

-- ======================== SEQUENCES =========================

CREATE SEQUENCE public.incident_ticket_seq;

-- ======================== TABLES ============================

-- Barangays
CREATE TABLE public.barangays (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  captain_name text,
  contact_phone text,
  municipality_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Zones (subdivisions within a barangay)
CREATE TABLE public.zones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  barangay_id uuid NOT NULL REFERENCES public.barangays(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Staff Profiles (linked to auth.users by id)
CREATE TABLE public.staff_profiles (
  id uuid PRIMARY KEY,  -- matches auth.users.id
  full_name text NOT NULL,
  phone text,
  barangay_id uuid REFERENCES public.barangays(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Staff Roles (separate table for RBAC)
CREATE TABLE public.staff_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,  -- references auth.users
  role public.staff_role NOT NULL DEFAULT 'staff',
  UNIQUE (user_id, role)
);

-- Incidents
CREATE TABLE public.incidents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_number text NOT NULL,
  category public.incident_category NOT NULL,
  severity public.incident_severity NOT NULL DEFAULT 'medium',
  status public.incident_status NOT NULL DEFAULT 'submitted',
  source public.incident_source NOT NULL,
  description text NOT NULL,
  address_text text NOT NULL,
  gps_lat numeric,
  gps_lng numeric,
  barangay_id uuid REFERENCES public.barangays(id),
  zone_id uuid REFERENCES public.zones(id),
  reporter_phone text,
  reporter_user_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Incident Assignments
CREATE TABLE public.incident_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id uuid NOT NULL REFERENCES public.incidents(id),
  assigned_to uuid NOT NULL,
  assigned_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Incident Comments
CREATE TABLE public.incident_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id uuid NOT NULL REFERENCES public.incidents(id),
  author_id uuid,
  body text NOT NULL,
  is_internal boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Incident Images
CREATE TABLE public.incident_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id uuid NOT NULL REFERENCES public.incidents(id),
  storage_path text NOT NULL,
  file_name text NOT NULL,
  file_size integer,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Incident Status History
CREATE TABLE public.incident_status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id uuid NOT NULL REFERENCES public.incidents(id),
  old_status public.incident_status,
  new_status public.incident_status NOT NULL,
  changed_by uuid,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- SMS Messages
CREATE TABLE public.sms_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  phone text NOT NULL,
  body text NOT NULL,
  direction public.sms_direction NOT NULL,
  itexmo_message_id text,
  parsed_ticket text,
  raw_payload jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Notifications
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  incident_id uuid REFERENCES public.incidents(id),
  type text NOT NULL,
  message text NOT NULL,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Bans
CREATE TABLE public.bans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type public.ban_type NOT NULL,
  value text NOT NULL,
  reason text,
  banned_by uuid,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Keyword Filters
CREATE TABLE public.keyword_filters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pattern text NOT NULL,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Rate Limits
CREATE TABLE public.rate_limits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL,
  action public.rate_limit_action NOT NULL,
  count integer NOT NULL DEFAULT 1,
  window_date date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ======================== FUNCTIONS =========================

CREATE OR REPLACE FUNCTION public.generate_ticket_number()
RETURNS text LANGUAGE plpgsql SET search_path TO 'public' AS $$
DECLARE
  seq_val BIGINT;
  year_str TEXT;
BEGIN
  seq_val := nextval('public.incident_ticket_seq');
  year_str := to_char(now(), 'YYYY');
  RETURN 'BRG-' || year_str || '-' || lpad(seq_val::text, 5, '0');
END;
$$;

CREATE OR REPLACE FUNCTION public.set_ticket_number()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  IF NEW.ticket_number IS NULL OR NEW.ticket_number = '' THEN
    NEW.ticket_number := public.generate_ticket_number();
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS staff_role LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT role FROM public.staff_roles WHERE user_id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.get_my_barangay_id()
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT barangay_id FROM public.staff_profiles WHERE id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.staff_roles
    WHERE user_id = auth.uid() AND role = 'super_admin'
  );
$$;

-- ======================== RLS POLICIES ======================

-- barangays
ALTER TABLE public.barangays ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff can view barangays" ON public.barangays FOR SELECT USING (true);
CREATE POLICY "Super admin can manage barangays" ON public.barangays FOR ALL USING (is_super_admin()) WITH CHECK (is_super_admin());

-- zones
ALTER TABLE public.zones ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff can view zones" ON public.zones FOR SELECT USING (true);
CREATE POLICY "Admin can manage zones" ON public.zones FOR ALL
  USING (get_my_role() IN ('super_admin', 'admin'))
  WITH CHECK (get_my_role() IN ('super_admin', 'admin'));

-- staff_profiles
ALTER TABLE public.staff_profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view their own profile" ON public.staff_profiles FOR SELECT
  USING (id = auth.uid() OR get_my_role() IN ('super_admin', 'admin'));
CREATE POLICY "Users can insert their own profile" ON public.staff_profiles FOR INSERT
  WITH CHECK (id = auth.uid());
CREATE POLICY "Users can update their own profile" ON public.staff_profiles FOR UPDATE
  USING (id = auth.uid()) WITH CHECK (id = auth.uid());

-- staff_roles
ALTER TABLE public.staff_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can read their own role" ON public.staff_roles FOR SELECT
  USING (user_id = auth.uid() OR is_super_admin());
CREATE POLICY "Super admin can manage roles" ON public.staff_roles FOR ALL
  USING (is_super_admin()) WITH CHECK (is_super_admin());

-- incidents
ALTER TABLE public.incidents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public can check incident status by ticket" ON public.incidents FOR SELECT USING (true);
CREATE POLICY "Staff can view incidents in their barangay" ON public.incidents FOR SELECT
  USING (is_super_admin() OR barangay_id = get_my_barangay_id() OR barangay_id IS NULL);
CREATE POLICY "Staff can update incident status" ON public.incidents FOR UPDATE
  USING (is_super_admin() OR barangay_id = get_my_barangay_id())
  WITH CHECK (is_super_admin() OR barangay_id = get_my_barangay_id());

-- incident_assignments
ALTER TABLE public.incident_assignments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff can view assignments" ON public.incident_assignments FOR SELECT
  USING (assigned_to = auth.uid() OR get_my_role() IN ('super_admin', 'admin', 'staff'));
CREATE POLICY "Staff can manage assignments" ON public.incident_assignments FOR ALL
  USING (get_my_role() IN ('super_admin', 'admin', 'staff'))
  WITH CHECK (get_my_role() IN ('super_admin', 'admin', 'staff'));

-- incident_comments
ALTER TABLE public.incident_comments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff can view comments" ON public.incident_comments FOR SELECT
  USING (EXISTS (SELECT 1 FROM incidents i WHERE i.id = incident_comments.incident_id
    AND (is_super_admin() OR i.barangay_id = get_my_barangay_id())));
CREATE POLICY "Staff can insert comments" ON public.incident_comments FOR INSERT
  WITH CHECK (author_id = auth.uid());

-- incident_images
ALTER TABLE public.incident_images ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public can view incident images" ON public.incident_images FOR SELECT USING (true);
CREATE POLICY "Service role can insert incident images" ON public.incident_images FOR INSERT WITH CHECK (true);
CREATE POLICY "Staff can delete incident images" ON public.incident_images FOR DELETE
  USING (get_my_role() IN ('super_admin', 'admin', 'staff'));

-- incident_status_history
ALTER TABLE public.incident_status_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff can view status history" ON public.incident_status_history FOR SELECT
  USING (EXISTS (SELECT 1 FROM incidents i WHERE i.id = incident_status_history.incident_id
    AND (is_super_admin() OR i.barangay_id = get_my_barangay_id())));

-- sms_messages
ALTER TABLE public.sms_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff can view SMS messages" ON public.sms_messages FOR SELECT
  USING (get_my_role() IN ('super_admin', 'admin', 'staff'));

-- notifications
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users see their own notifications" ON public.notifications FOR SELECT
  USING (user_id = auth.uid());
CREATE POLICY "Users can mark their notifications read" ON public.notifications FOR UPDATE
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- bans
ALTER TABLE public.bans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admin can manage bans" ON public.bans FOR ALL
  USING (get_my_role() IN ('super_admin', 'admin'))
  WITH CHECK (get_my_role() IN ('super_admin', 'admin'));

-- keyword_filters
ALTER TABLE public.keyword_filters ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admin can manage keyword filters" ON public.keyword_filters FOR ALL
  USING (get_my_role() IN ('super_admin', 'admin'))
  WITH CHECK (get_my_role() IN ('super_admin', 'admin'));

-- rate_limits
ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;
CREATE POLICY "No public access to rate_limits" ON public.rate_limits FOR ALL
  USING (is_super_admin());

-- ======================== STORAGE ===========================

-- Bucket: incident-photos (public)
