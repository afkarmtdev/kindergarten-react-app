-- Migration: storage policies by role
-- The browser uploads, replaces and removes files in Supabase Storage itself, with the
-- logged-in user's JWT. Until now every bucket let any authenticated login write anywhere in
-- it, and read the two private buckets (payment proofs, resumes), whatever that login's role
-- on the Permissions page. This gates each bucket on the module that owns it, through
-- public.staff_can() from 20261213120000_staff_roles_permissions.sql:
--
--   upload (INSERT) and overwrite (UPDATE, used by upsert)  create or edit on the module
--   remove (DELETE, used when a photo is replaced)           edit or delete on the module
--   read (SELECT) of the private buckets                     view on the module
--
-- Settings has no create or delete action, so its buckets come down to settings edit.
-- Untouched: the public-read policies of the photo buckets and the anon resume upload under
-- applications/ (both granted to anon as well, so the drop below skips them). Public URLs of
-- public buckets never go through these policies, so the landing page and portal are
-- unaffected. The backend uses the service role and bypasses all of this.

BEGIN;

-- Drop every storage policy granted to the authenticated role alone: the old bucket-wide
-- "Auth users can ..." policies, plus this migration's own policies when it is run again.
DO $$
DECLARE pol record;
BEGIN
  FOR pol IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND roles = ARRAY['authenticated']::name[]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON storage.objects', pol.policyname);
  END LOOP;
END $$;

-- Writes, per bucket and the module that owns it. Private buckets also get a gated read.
DO $$
DECLARE b record;
BEGIN
  FOR b IN
    SELECT * FROM (VALUES
      ('student-photos',       'students',      'student photos',       false),
      ('gallery-photos',       'gallery',       'gallery photos',       false),
      ('announcement-banners', 'announcements', 'announcement banners', false),
      ('testimonial-avatars',  'testimonials',  'testimonial avatars',  false),
      ('artwork-photos',       'art_wall',      'artwork photos',       false),
      ('portfolio-photos',     'portfolio',     'portfolio photos',     false),
      ('school-media',         'settings',      'school media',         false),
      ('school-logo',          'settings',      'school logo',          false),
      ('payment-proofs',       'fees',          'payment proofs',       true),
      ('resumes',              'careers',       'resumes',              true)
    ) AS m(bucket, module, label, private)
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON storage.objects', 'Staff can upload ' || b.label);
    EXECUTE format(
      'CREATE POLICY %I ON storage.objects FOR INSERT TO authenticated
         WITH CHECK (bucket_id = %L AND ((SELECT public.staff_can(%L, %L)) OR (SELECT public.staff_can(%L, %L))))',
      'Staff can upload ' || b.label, b.bucket, b.module, 'create', b.module, 'edit');

    EXECUTE format('DROP POLICY IF EXISTS %I ON storage.objects', 'Staff can overwrite ' || b.label);
    EXECUTE format(
      'CREATE POLICY %I ON storage.objects FOR UPDATE TO authenticated
         USING (bucket_id = %L AND ((SELECT public.staff_can(%L, %L)) OR (SELECT public.staff_can(%L, %L))))',
      'Staff can overwrite ' || b.label, b.bucket, b.module, 'create', b.module, 'edit');

    EXECUTE format('DROP POLICY IF EXISTS %I ON storage.objects', 'Staff can remove ' || b.label);
    EXECUTE format(
      'CREATE POLICY %I ON storage.objects FOR DELETE TO authenticated
         USING (bucket_id = %L AND ((SELECT public.staff_can(%L, %L)) OR (SELECT public.staff_can(%L, %L))))',
      'Staff can remove ' || b.label, b.bucket, b.module, 'edit', b.module, 'delete');

    IF b.private THEN
      EXECUTE format('DROP POLICY IF EXISTS %I ON storage.objects', 'Staff can read ' || b.label);
      EXECUTE format(
        'CREATE POLICY %I ON storage.objects FOR SELECT TO authenticated
           USING (bucket_id = %L AND (SELECT public.staff_can(%L, %L)))',
        'Staff can read ' || b.label, b.bucket, b.module, 'view');
    END IF;
  END LOOP;
END $$;

COMMIT;
