
-- ============================================================
-- ENUMS
-- ============================================================
CREATE TYPE public.incident_category AS ENUM (
  'flood', 'fire', 'medical', 'crime', 'infrastructure',
  'environmental', 'utility', 'other'
);

CREATE TYPE public.incident_severity AS ENUM (
  'low', 'medium', 'high', 'critical'
);

CREATE TYPE public.incident_status AS ENUM (
  'submitted', 'under_review', 'verified', 'assigned',
  'in_progress', 'resolved', 'closed', 'rejected'
);

CREATE TYPE public.incident_source AS ENUM (
  'web_free', 'sms', 'app'
);

CREATE TYPE public.staff_role AS ENUM (
  'super_admin', 'admin', 'staff', 'responder'
);

CREATE TYPE public.ban_type AS ENUM (
  'phone', 'device', 'user'
);

CREATE TYPE public.sms_direction AS ENUM (
  'inbound', 'outbound'
);

CREATE TYPE public.rate_limit_action AS ENUM (
  'report', 'status'
);

-- ============================================================
-- TABLES
-- ============================================================

-- Barangays
CREATE TABLE public.barangays (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  municipality_id UUID,
  name TEXT NOT NULL,
  captain_name TEXT,
  contact_phone TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Zones (Puroks)
CREATE TABLE public.zones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  barangay_id UUID NOT NULL REFERENCES public.barangays(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Staff profiles (linked to auth.users)
CREATE TABLE public.staff_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  barangay_id UUID REFERENCES public.barangays(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  phone TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Staff roles (separate table, no privilege escalation)
CREATE TABLE public.staff_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.staff_role NOT NULL DEFAULT 'staff',
  UNIQUE(user_id)
);

-- Incidents
CREATE TABLE public.incidents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_number TEXT UNIQUE NOT NULL,
  barangay_id UUID REFERENCES public.barangays(id) ON DELETE SET NULL,
  zone_id UUID REFERENCES public.zones(id) ON DELETE SET NULL,
  category public.incident_category NOT NULL,
  severity public.incident_severity NOT NULL DEFAULT 'medium',
  status public.incident_status NOT NULL DEFAULT 'submitted',
  source public.incident_source NOT NULL,
  reporter_phone TEXT,
  reporter_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  gps_lat NUMERIC(10, 7),
  gps_lng NUMERIC(10, 7),
  address_text TEXT NOT NULL,
  description TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Incident status history
CREATE TABLE public.incident_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id UUID NOT NULL REFERENCES public.incidents(id) ON DELETE CASCADE,
  old_status public.incident_status,
  new_status public.incident_status NOT NULL,
  changed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Incident assignments
CREATE TABLE public.incident_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id UUID NOT NULL REFERENCES public.incidents(id) ON DELETE CASCADE,
  assigned_to UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  assigned_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Incident comments
CREATE TABLE public.incident_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id UUID NOT NULL REFERENCES public.incidents(id) ON DELETE CASCADE,
  author_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  body TEXT NOT NULL,
  is_internal BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- SMS messages log
CREATE TABLE public.sms_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  direction public.sms_direction NOT NULL,
  phone TEXT NOT NULL,
  body TEXT NOT NULL,
  raw_payload JSONB,
  parsed_ticket TEXT,
  itexmo_message_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Rate limits
CREATE TABLE public.rate_limits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT NOT NULL,
  action public.rate_limit_action NOT NULL,
  count INTEGER NOT NULL DEFAULT 1,
  window_date DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(key, action, window_date)
);

-- Bans
CREATE TABLE public.bans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type public.ban_type NOT NULL,
  value TEXT NOT NULL,
  reason TEXT,
  banned_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ
);

-- Notifications
CREATE TABLE public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  incident_id UUID REFERENCES public.incidents(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  message TEXT NOT NULL,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Keyword filters (for SMS/web spam)
CREATE TABLE public.keyword_filters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pattern TEXT NOT NULL,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================
-- INDEXES
-- ============================================================
CREATE INDEX idx_incidents_status_barangay ON public.incidents(status, barangay_id, created_at DESC);
CREATE UNIQUE INDEX idx_incidents_ticket ON public.incidents(ticket_number);
CREATE INDEX idx_incidents_reporter_phone ON public.incidents(reporter_phone, created_at);
CREATE UNIQUE INDEX idx_rate_limits_key ON public.rate_limits(key, action, window_date);
CREATE INDEX idx_bans_type_value ON public.bans(type, value);
CREATE INDEX idx_sms_messages_phone ON public.sms_messages(phone, created_at);
CREATE INDEX idx_notifications_user ON public.notifications(user_id, created_at DESC);
CREATE INDEX idx_incident_assignments_incident ON public.incident_assignments(incident_id);
CREATE INDEX idx_incident_comments_incident ON public.incident_comments(incident_id);
CREATE INDEX idx_zones_barangay ON public.zones(barangay_id);

-- ============================================================
-- UPDATED_AT TRIGGER FUNCTION
-- ============================================================
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER update_incidents_updated_at
  BEFORE UPDATE ON public.incidents
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_staff_profiles_updated_at
  BEFORE UPDATE ON public.staff_profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================================
-- TICKET NUMBER GENERATION
-- ============================================================
CREATE SEQUENCE IF NOT EXISTS public.incident_ticket_seq START 1;

CREATE OR REPLACE FUNCTION public.generate_ticket_number()
RETURNS TEXT AS $$
DECLARE
  seq_val BIGINT;
  year_str TEXT;
BEGIN
  seq_val := nextval('public.incident_ticket_seq');
  year_str := to_char(now(), 'YYYY');
  RETURN 'BRG-' || year_str || '-' || lpad(seq_val::text, 5, '0');
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Auto-generate ticket number on insert
CREATE OR REPLACE FUNCTION public.set_ticket_number()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.ticket_number IS NULL OR NEW.ticket_number = '' THEN
    NEW.ticket_number := public.generate_ticket_number();
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER trigger_set_ticket_number
  BEFORE INSERT ON public.incidents
  FOR EACH ROW EXECUTE FUNCTION public.set_ticket_number();

-- ============================================================
-- ROLE HELPER (SECURITY DEFINER — prevents RLS recursion)
-- ============================================================
CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS public.staff_role AS $$
  SELECT role FROM public.staff_roles WHERE user_id = auth.uid() LIMIT 1;
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.get_my_barangay_id()
RETURNS UUID AS $$
  SELECT barangay_id FROM public.staff_profiles WHERE id = auth.uid() LIMIT 1;
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.staff_roles
    WHERE user_id = auth.uid() AND role = 'super_admin'
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================
ALTER TABLE public.barangays ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incident_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incident_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incident_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sms_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.keyword_filters ENABLE ROW LEVEL SECURITY;

-- BARANGAYS — all staff can read
CREATE POLICY "Staff can view barangays"
  ON public.barangays FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Super admin can manage barangays"
  ON public.barangays FOR ALL
  TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- ZONES — all staff can read
CREATE POLICY "Staff can view zones"
  ON public.zones FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Admin can manage zones"
  ON public.zones FOR ALL
  TO authenticated
  USING (public.get_my_role() IN ('super_admin', 'admin'))
  WITH CHECK (public.get_my_role() IN ('super_admin', 'admin'));

-- STAFF PROFILES — own profile + admin can see their barangay
CREATE POLICY "Users can view their own profile"
  ON public.staff_profiles FOR SELECT
  TO authenticated
  USING (id = auth.uid() OR public.get_my_role() IN ('super_admin', 'admin'));

CREATE POLICY "Users can update their own profile"
  ON public.staff_profiles FOR UPDATE
  TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

CREATE POLICY "Users can insert their own profile"
  ON public.staff_profiles FOR INSERT
  TO authenticated
  WITH CHECK (id = auth.uid());

-- STAFF ROLES — only super_admin can manage, all authenticated can read their own
CREATE POLICY "Users can read their own role"
  ON public.staff_roles FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() OR public.is_super_admin());

CREATE POLICY "Super admin can manage roles"
  ON public.staff_roles FOR ALL
  TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- INCIDENTS — staff sees own barangay, super_admin sees all, no direct public insert
CREATE POLICY "Staff can view incidents in their barangay"
  ON public.incidents FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin()
    OR barangay_id = public.get_my_barangay_id()
  );

CREATE POLICY "Staff can update incident status"
  ON public.incidents FOR UPDATE
  TO authenticated
  USING (
    public.is_super_admin()
    OR barangay_id = public.get_my_barangay_id()
  )
  WITH CHECK (
    public.is_super_admin()
    OR barangay_id = public.get_my_barangay_id()
  );

-- INCIDENT STATUS HISTORY — read only for staff
CREATE POLICY "Staff can view status history"
  ON public.incident_status_history FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.incidents i
      WHERE i.id = incident_id
        AND (public.is_super_admin() OR i.barangay_id = public.get_my_barangay_id())
    )
  );

-- INCIDENT ASSIGNMENTS
CREATE POLICY "Staff can view assignments"
  ON public.incident_assignments FOR SELECT
  TO authenticated
  USING (
    assigned_to = auth.uid()
    OR public.get_my_role() IN ('super_admin', 'admin', 'staff')
  );

CREATE POLICY "Staff can manage assignments"
  ON public.incident_assignments FOR ALL
  TO authenticated
  USING (public.get_my_role() IN ('super_admin', 'admin', 'staff'))
  WITH CHECK (public.get_my_role() IN ('super_admin', 'admin', 'staff'));

-- INCIDENT COMMENTS
CREATE POLICY "Staff can view comments"
  ON public.incident_comments FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.incidents i
      WHERE i.id = incident_id
        AND (public.is_super_admin() OR i.barangay_id = public.get_my_barangay_id())
    )
  );

CREATE POLICY "Staff can insert comments"
  ON public.incident_comments FOR INSERT
  TO authenticated
  WITH CHECK (author_id = auth.uid());

-- SMS MESSAGES — admin/staff read, no public access
CREATE POLICY "Staff can view SMS messages"
  ON public.sms_messages FOR SELECT
  TO authenticated
  USING (public.get_my_role() IN ('super_admin', 'admin', 'staff'));

-- RATE LIMITS — no public access
CREATE POLICY "No public access to rate_limits"
  ON public.rate_limits FOR ALL
  TO authenticated
  USING (public.is_super_admin());

-- BANS — admin can read/manage
CREATE POLICY "Admin can manage bans"
  ON public.bans FOR ALL
  TO authenticated
  USING (public.get_my_role() IN ('super_admin', 'admin'))
  WITH CHECK (public.get_my_role() IN ('super_admin', 'admin'));

-- NOTIFICATIONS — users see only their own
CREATE POLICY "Users see their own notifications"
  ON public.notifications FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can mark their notifications read"
  ON public.notifications FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- KEYWORD FILTERS — admin can manage
CREATE POLICY "Admin can manage keyword filters"
  ON public.keyword_filters FOR ALL
  TO authenticated
  USING (public.get_my_role() IN ('super_admin', 'admin'))
  WITH CHECK (public.get_my_role() IN ('super_admin', 'admin'));

-- ============================================================
-- REALTIME
-- ============================================================
ALTER PUBLICATION supabase_realtime ADD TABLE public.incidents;
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
ALTER PUBLICATION supabase_realtime ADD TABLE public.incident_comments;

-- ============================================================
-- SEED: Sample barangays for demo
-- ============================================================
INSERT INTO public.barangays (name, captain_name, contact_phone) VALUES
  ('Barangay Poblacion', 'Juan dela Cruz', '09171234567'),
  ('Barangay San Jose', 'Maria Santos', '09181234567'),
  ('Barangay Bagumbayan', 'Pedro Reyes', '09191234567'),
  ('Barangay Maliwanag', 'Ana Bautista', '09201234567'),
  ('Barangay Pag-asa', 'Carlo Mendoza', '09211234567');

-- Seed zones for Poblacion
INSERT INTO public.zones (barangay_id, name)
SELECT id, unnest(ARRAY['Purok 1', 'Purok 2', 'Purok 3', 'Purok 4', 'Purok 5', 'Purok 6'])
FROM public.barangays WHERE name = 'Barangay Poblacion';

INSERT INTO public.zones (barangay_id, name)
SELECT id, unnest(ARRAY['Purok 1', 'Purok 2', 'Purok 3', 'Purok 4'])
FROM public.barangays WHERE name = 'Barangay San Jose';
