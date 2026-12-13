-- Migration: class batches per academic year, teacher link, enrolment history, year rollover
-- A class row is one batch (Rose 2026, Rose 2027), but nothing treated the year as real:
--   * the teacher was typed text, unconnected to the teacher's staff login;
--   * a student had one class_id, so moving to next year's batch erased where they had been;
--   * the school had no "current year", and moving a whole year up was one class at a time
--     through several separate writes that could stop half way.
--
-- This adds:
--   classrooms.level          optional age level (4, 5, 6) so a new year can suggest 4 -> 5 -> 6 -> graduate
--   classrooms.teacher_id     the teacher's staff login (teacher_name stays as the displayed name)
--   school_info.current_academic_year
--   student_enrolments        one row per student per batch, opened and closed by a trigger on
--                             students, so every write path (form, CSV import, bulk status,
--                             graduate, rollover) records history without remembering to
--   rollover_academic_year()  moves or graduates every student of the closing batches, closes
--                             those batches and sets the current year, in one transaction

BEGIN;

-- ── Class batches ───────────────────────────────────────────────────────────────────────

ALTER TABLE classrooms ADD COLUMN IF NOT EXISTS level smallint;
ALTER TABLE classrooms ADD COLUMN IF NOT EXISTS teacher_id uuid;

ALTER TABLE classrooms DROP CONSTRAINT IF EXISTS classrooms_level_check;
ALTER TABLE classrooms ADD CONSTRAINT classrooms_level_check CHECK (level IN (4, 5, 6));

-- A removed login leaves the batch with its typed teacher_name.
ALTER TABLE classrooms DROP CONSTRAINT IF EXISTS classrooms_teacher_id_fkey;
ALTER TABLE classrooms ADD CONSTRAINT classrooms_teacher_id_fkey
  FOREIGN KEY (teacher_id) REFERENCES staff_accounts(user_id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_classrooms_academic_year ON classrooms (academic_year);
CREATE INDEX IF NOT EXISTS idx_classrooms_teacher_id ON classrooms (teacher_id);

-- ── Current academic year ───────────────────────────────────────────────────────────────

ALTER TABLE school_info ADD COLUMN IF NOT EXISTS current_academic_year text;

ALTER TABLE school_info DROP CONSTRAINT IF EXISTS school_info_current_academic_year_check;
ALTER TABLE school_info ADD CONSTRAINT school_info_current_academic_year_check
  CHECK (current_academic_year ~ '^[0-9]{4}$');

-- Start from the newest year that has an active batch, else this calendar year.
UPDATE school_info
SET current_academic_year = COALESCE(
  (SELECT max(academic_year) FROM classrooms WHERE deleted_at IS NULL AND status = 'active'),
  to_char(now(), 'YYYY')
)
WHERE current_academic_year IS NULL;

-- ── Enrolment history ───────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS student_enrolments (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id   uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  class_id     uuid NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
  started_on   date NOT NULL DEFAULT CURRENT_DATE,
  ended_on     date,
  outcome      text CHECK (outcome IN ('promoted', 'transferred', 'graduated', 'withdrawn')),
  created_at   timestamptz NOT NULL DEFAULT now(),
  created_by   uuid,
  modified_at  timestamptz,
  modified_by  uuid,
  deleted_at   timestamptz,
  deleted_by   uuid
);

CREATE INDEX IF NOT EXISTS idx_student_enrolments_student ON student_enrolments (student_id, started_on);
CREATE INDEX IF NOT EXISTS idx_student_enrolments_class ON student_enrolments (class_id);

-- A student sits in one batch at a time.
CREATE UNIQUE INDEX IF NOT EXISTS student_enrolments_one_open
  ON student_enrolments (student_id) WHERE ended_on IS NULL AND deleted_at IS NULL;

-- Service role only: no policies, like every other table since 20261213120000.
ALTER TABLE student_enrolments ENABLE ROW LEVEL SECURITY;

-- Students already placed get one open row, dated from the day the student was added
-- (earlier moves were never recorded). Safe to re-run: skips students with an open row.
INSERT INTO student_enrolments (student_id, class_id, started_on, created_by)
SELECT s.id, s.class_id, s.created_at::date, s.created_by
FROM students s
WHERE s.class_id IS NOT NULL
  AND s.status = 'active'
  AND s.deleted_at IS NULL
  AND NOT EXISTS (
    SELECT 1 FROM student_enrolments e
    WHERE e.student_id = s.id AND e.ended_on IS NULL AND e.deleted_at IS NULL
  );

-- "Placed" = active, not deleted, with a class. Leaving that state closes the open row;
-- entering it (or changing class while in it) opens a new one.
CREATE OR REPLACE FUNCTION public.sync_student_enrolment()
RETURNS trigger LANGUAGE plpgsql
SECURITY INVOKER SET search_path = public
AS $$
DECLARE
  was_placed boolean := false;
  is_placed  boolean;
  v_outcome  text;
  v_old_year text;
  v_new_year text;
BEGIN
  is_placed := NEW.class_id IS NOT NULL AND NEW.status = 'active' AND NEW.deleted_at IS NULL;

  IF TG_OP = 'UPDATE' THEN
    was_placed := OLD.class_id IS NOT NULL AND OLD.status = 'active' AND OLD.deleted_at IS NULL;
    IF was_placed AND is_placed AND OLD.class_id = NEW.class_id THEN
      RETURN NEW;
    END IF;
  END IF;

  IF was_placed THEN
    IF NEW.status = 'graduated' THEN
      v_outcome := 'graduated';
    ELSIF NOT is_placed THEN
      v_outcome := 'withdrawn';
    ELSE
      SELECT academic_year INTO v_old_year FROM classrooms WHERE id = OLD.class_id;
      SELECT academic_year INTO v_new_year FROM classrooms WHERE id = NEW.class_id;
      v_outcome := CASE WHEN v_new_year > v_old_year THEN 'promoted' ELSE 'transferred' END;
    END IF;

    UPDATE student_enrolments
    SET ended_on = CURRENT_DATE, outcome = v_outcome, modified_at = now(), modified_by = NEW.modified_by
    WHERE student_id = NEW.id AND ended_on IS NULL AND deleted_at IS NULL;
  END IF;

  IF is_placed THEN
    INSERT INTO student_enrolments (student_id, class_id, started_on, created_by)
    VALUES (NEW.id, NEW.class_id, CURRENT_DATE, COALESCE(NEW.modified_by, NEW.created_by));
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS students_sync_enrolment ON students;
CREATE TRIGGER students_sync_enrolment
  AFTER INSERT OR UPDATE OF class_id, status, deleted_at ON students
  FOR EACH ROW EXECUTE FUNCTION public.sync_student_enrolment();

-- ── Year rollover ───────────────────────────────────────────────────────────────────────
-- p_plans: [{ "class_id": uuid, "to": "graduate" | <class uuid>,
--             "exceptions": [{ "student_id": uuid, "to": "graduate" | "leave" | <class uuid> }] }]
-- Every active student of each listed batch goes to the batch's "to", unless listed in its
-- exceptions. "graduate" sets the student graduated, "leave" sets them inactive, a class id
-- moves them there (it must be an active batch of p_to_year). The listed batches are then
-- closed (status graduated) and p_to_year becomes the current year. All or nothing.
CREATE OR REPLACE FUNCTION public.rollover_academic_year(p_to_year text, p_plans jsonb, p_actor uuid)
RETURNS jsonb LANGUAGE plpgsql
SECURITY INVOKER SET search_path = public
AS $$
DECLARE
  v_bad       int;
  v_moved     int;
  v_graduated int;
  v_left      int;
  v_closed    int;
BEGIN
  IF p_to_year !~ '^[0-9]{4}$' THEN
    RAISE EXCEPTION 'rollover: invalid year';
  END IF;
  IF p_plans IS NULL OR jsonb_typeof(p_plans) <> 'array' OR jsonb_array_length(p_plans) = 0 THEN
    RAISE EXCEPTION 'rollover: no classes given';
  END IF;

  -- Every closing batch must be live and active.
  SELECT count(*) INTO v_bad
  FROM jsonb_array_elements(p_plans) p
  LEFT JOIN classrooms c
    ON c.id = (p ->> 'class_id')::uuid AND c.deleted_at IS NULL AND c.status = 'active'
  WHERE c.id IS NULL;
  IF v_bad > 0 THEN
    RAISE EXCEPTION 'rollover: source class not found or not active';
  END IF;

  -- Every destination batch must be live, active, in the new year and not one being closed.
  WITH dests AS (
    SELECT p ->> 'to' AS dest FROM jsonb_array_elements(p_plans) p
    UNION ALL
    SELECT e ->> 'to'
    FROM jsonb_array_elements(p_plans) p,
         jsonb_array_elements(COALESCE(p -> 'exceptions', '[]'::jsonb)) e
  )
  SELECT count(*) INTO v_bad
  FROM dests d
  LEFT JOIN classrooms c
    ON c.id = CASE WHEN d.dest IN ('graduate', 'leave') THEN NULL ELSE d.dest::uuid END
   AND c.deleted_at IS NULL AND c.status = 'active' AND c.academic_year = p_to_year
  WHERE d.dest IS NULL
     OR (d.dest NOT IN ('graduate', 'leave') AND c.id IS NULL)
     OR c.id IN (SELECT (p ->> 'class_id')::uuid FROM jsonb_array_elements(p_plans) p);
  IF v_bad > 0 THEN
    RAISE EXCEPTION 'rollover: destination class not found, not active or not in the new year';
  END IF;

  WITH plan AS (
    SELECT (p ->> 'class_id')::uuid AS class_id,
           p ->> 'to' AS dest,
           COALESCE(p -> 'exceptions', '[]'::jsonb) AS exceptions
    FROM jsonb_array_elements(p_plans) p
  ),
  ex AS (
    SELECT (e ->> 'student_id')::uuid AS student_id, e ->> 'to' AS dest
    FROM plan, jsonb_array_elements(plan.exceptions) e
  ),
  moves AS (
    SELECT s.id, COALESCE(ex.dest, plan.dest) AS dest
    FROM students s
    JOIN plan ON plan.class_id = s.class_id
    LEFT JOIN ex ON ex.student_id = s.id
    WHERE s.deleted_at IS NULL AND s.status = 'active'
  ),
  upd AS (
    UPDATE students s
    SET status = CASE m.dest WHEN 'graduate' THEN 'graduated' WHEN 'leave' THEN 'inactive' ELSE s.status END,
        class_id = CASE WHEN m.dest IN ('graduate', 'leave') THEN s.class_id ELSE m.dest::uuid END,
        modified_at = now(),
        modified_by = p_actor
    FROM moves m
    WHERE s.id = m.id
    RETURNING m.dest
  )
  SELECT count(*) FILTER (WHERE dest NOT IN ('graduate', 'leave')),
         count(*) FILTER (WHERE dest = 'graduate'),
         count(*) FILTER (WHERE dest = 'leave')
  INTO v_moved, v_graduated, v_left
  FROM upd;

  UPDATE classrooms
  SET status = 'graduated', modified_at = now(), modified_by = p_actor
  WHERE id IN (SELECT (p ->> 'class_id')::uuid FROM jsonb_array_elements(p_plans) p);
  GET DIAGNOSTICS v_closed = ROW_COUNT;

  UPDATE school_info
  SET current_academic_year = p_to_year, updated_at = now(), modified_by = p_actor;

  RETURN jsonb_build_object(
    'moved', v_moved, 'graduated', v_graduated, 'left', v_left, 'closed', v_closed
  );
END;
$$;

-- Only the API (service role) calls it. As SECURITY INVOKER it could not touch a row for
-- a browser login anyway (RLS, no policies), but there is no reason to expose it.
REVOKE EXECUTE ON FUNCTION public.rollover_academic_year(text, jsonb, uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.rollover_academic_year(text, jsonb, uuid) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rollover_academic_year(text, jsonb, uuid) TO service_role;

COMMIT;
