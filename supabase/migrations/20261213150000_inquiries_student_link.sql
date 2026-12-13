-- Migration: link an enquiry to the student it became
-- The Enrol a child flow (POST /api/students/enrol) can start from an enquiry. When it saves,
-- it marks the enquiry enrolled and records the new student here, so the enquiry page shows
-- "Already enrolled as <name>" instead of offering to enrol the same child twice.
-- Nullable: older enquiries, and ones closed without enrolling, have no student.
-- ON DELETE SET NULL: students are soft-deleted in the app, but a hard delete must not take
-- the enquiry with it.

BEGIN;

ALTER TABLE inquiries
  ADD COLUMN IF NOT EXISTS student_id UUID REFERENCES students(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_inquiries_student_id
  ON inquiries (student_id)
  WHERE student_id IS NOT NULL;

COMMIT;
