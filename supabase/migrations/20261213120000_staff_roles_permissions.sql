-- Migration: staff roles and module permissions
-- Until now every Supabase Auth login was a full admin. This adds roles (three built-in:
-- superadmin, teacher, staff; plus custom ones a superadmin creates), a per-role grant of
-- view / create / edit / delete on each admin module, and one role per login.
--
-- Every login that exists when this runs becomes a superadmin, so nobody is locked out;
-- a superadmin then moves staff to Teacher, Staff or a custom role on the Permissions page.
--
-- The backend (service role) is the only reader and writer of these tables, and it enforces
-- the grants on every /api request. For that to mean anything, a staff login must not be
-- able to skip the API and call PostgREST with its own JWT and the publishable key, so this
-- also drops every table policy granted to the authenticated role (the frontend reads no
-- tables directly; it only uses Storage) and enables RLS on every public table. The one
-- exception is attendance, which Realtime reads as the logged-in user: its SELECT policy is
-- recreated and gated by staff_can('attendance', 'view').

BEGIN;

-- ── Tables ──────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS roles (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key          text UNIQUE CHECK (key IN ('superadmin', 'teacher', 'staff')),
  name         text NOT NULL,
  description  text,
  is_system    boolean NOT NULL DEFAULT false,
  created_at   timestamptz NOT NULL DEFAULT now(),
  created_by   uuid,
  modified_at  timestamptz,
  modified_by  uuid,
  deleted_at   timestamptz,
  deleted_by   uuid
);

CREATE UNIQUE INDEX IF NOT EXISTS roles_live_name_key ON roles (lower(name)) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS role_permissions (
  role_id      uuid NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  module       text NOT NULL,
  can_view     boolean NOT NULL DEFAULT false,
  can_create   boolean NOT NULL DEFAULT false,
  can_edit     boolean NOT NULL DEFAULT false,
  can_delete   boolean NOT NULL DEFAULT false,
  modified_at  timestamptz NOT NULL DEFAULT now(),
  modified_by  uuid,
  PRIMARY KEY (role_id, module)
);

CREATE TABLE IF NOT EXISTS staff_accounts (
  user_id      uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name    text,
  role_id      uuid REFERENCES roles(id),
  created_at   timestamptz NOT NULL DEFAULT now(),
  created_by   uuid,
  modified_at  timestamptz,
  modified_by  uuid
);

CREATE INDEX IF NOT EXISTS staff_accounts_role_id_idx ON staff_accounts (role_id);

-- Service role only: no policies, so the authenticated and anon roles see nothing.
ALTER TABLE roles            ENABLE ROW LEVEL SECURITY;
ALTER TABLE role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff_accounts   ENABLE ROW LEVEL SECURITY;

-- ── Built-in roles ──────────────────────────────────────────────────────────────────────

INSERT INTO roles (key, name, description, is_system) VALUES
  ('superadmin', 'Superadmin', 'Full access to every module, plus Permissions.', true),
  ('teacher',    'Teacher',    'Classroom work: attendance, daily reports, portfolio, incidents.', true),
  ('staff',      'Staff',      'Office work: enrolment, parents, fees, website content.', true)
ON CONFLICT (key) DO NOTHING;

-- Starting grants for Teacher and Staff (a superadmin changes them on the Permissions page).
-- Superadmin has no rows: the backend treats it as allowed everywhere.
INSERT INTO role_permissions (role_id, module, can_view, can_create, can_edit, can_delete)
SELECT r.id, g.module, g.v, g.c, g.e, g.d
FROM roles r
JOIN (VALUES
  ('teacher', 'dashboard',     true,  false, false, false),
  ('teacher', 'students',      true,  false, false, false),
  ('teacher', 'medical',       true,  false, false, false),
  ('teacher', 'portfolio',     true,  true,  true,  false),
  ('teacher', 'classes',       true,  false, false, false),
  ('teacher', 'attendance',    true,  false, true,  false),
  ('teacher', 'daily_reports', true,  false, true,  false),
  ('teacher', 'incidents',     true,  true,  true,  false),
  ('teacher', 'announcements', true,  false, false, false),
  ('teacher', 'gallery',       true,  true,  false, false),
  ('teacher', 'art_wall',      true,  true,  true,  false),
  ('staff',   'dashboard',     true,  false, false, false),
  ('staff',   'students',      true,  true,  true,  false),
  ('staff',   'medical',       true,  false, false, false),
  ('staff',   'classes',       true,  false, false, false),
  ('staff',   'parents',       true,  false, true,  false),
  ('staff',   'attendance',    true,  false, false, false),
  ('staff',   'fees',          true,  true,  true,  false),
  ('staff',   'announcements', true,  true,  true,  false),
  ('staff',   'gallery',       true,  true,  true,  false),
  ('staff',   'testimonials',  true,  true,  true,  false),
  ('staff',   'inquiries',     true,  false, true,  false),
  ('staff',   'careers',       true,  true,  true,  false),
  ('staff',   'settings',      true,  false, false, false)
) AS g(role_key, module, v, c, e, d) ON g.role_key = r.key
ON CONFLICT (role_id, module) DO NOTHING;

-- Every login that exists today keeps full access.
INSERT INTO staff_accounts (user_id, full_name, role_id)
SELECT u.id, u.raw_user_meta_data ->> 'full_name', (SELECT id FROM roles WHERE key = 'superadmin')
FROM auth.users u
ON CONFLICT (user_id) DO NOTHING;

-- ── Permission check usable from RLS ────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.staff_can(p_module text, p_action text)
RETURNS boolean LANGUAGE sql STABLE
SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM staff_accounts s
    JOIN roles r ON r.id = s.role_id AND r.deleted_at IS NULL
    LEFT JOIN role_permissions p ON p.role_id = r.id AND p.module = p_module
    WHERE s.user_id = auth.uid()
      AND (
        r.key = 'superadmin'
        OR CASE p_action
             WHEN 'view'   THEN p.can_view
             WHEN 'create' THEN p.can_create
             WHEN 'edit'   THEN p.can_edit
             WHEN 'delete' THEN p.can_delete
             ELSE false
           END
      )
  );
$$;

REVOKE EXECUTE ON FUNCTION public.staff_can(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.staff_can(text, text) TO authenticated;

-- ── Close the PostgREST side door ───────────────────────────────────────────────────────

-- RLS on every public table (service role bypasses it; the app reads tables only through the API).
DO $$
DECLARE t record;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
  END LOOP;
END $$;

-- Drop every public-table policy granted to the authenticated role alone. Policies for anon
-- (landing page reads, public inquiry and application inserts) and Storage policies stay.
DO $$
DECLARE pol record;
BEGIN
  FOR pol IN
    SELECT policyname, tablename FROM pg_policies
    WHERE schemaname = 'public' AND roles = ARRAY['authenticated']::name[]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', pol.policyname, pol.tablename);
  END LOOP;
END $$;

-- Attendance Realtime runs as the logged-in user, so it keeps a gated read.
DROP POLICY IF EXISTS "Staff with attendance view read attendance" ON attendance;
CREATE POLICY "Staff with attendance view read attendance" ON attendance
  FOR SELECT TO authenticated
  USING (public.staff_can('attendance', 'view'));

COMMIT;
