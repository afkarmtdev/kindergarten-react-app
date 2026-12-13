// Shared types between frontend and backend.
// Both packages import from '@kindergarten/types' — do not duplicate these elsewhere.

// ─── Audit Trail ─────────────────────────────────────────────────────────────
// Optional audit fields present on all resource types.
// All fields are optional because they may not be present on older records
// created before the audit migration.
export interface AuditFields {
  created_by?: string | null
  modified_at?: string | null
  modified_by?: string | null
  deleted_at?: string | null
  deleted_by?: string | null
}

export interface StudentParent {
  full_name: string
  email: string | null
  phone: string
}

export type StudentStatus = 'active' | 'graduated' | 'inactive'

export interface Student extends AuditFields {
  id: string
  full_name: string
  date_of_birth: string
  gender: 'male' | 'female'
  class_id?: string | null
  class_name?: string | null // derived via join with classrooms; not stored on the row
  status: StudentStatus
  parent?: StudentParent | null // derived via join through parent_students → parents
  photo_url?: string
  created_at: string
}

export interface AttendanceRecord extends AuditFields {
  id: string
  student_id: string
  date: string
  status: 'present' | 'absent' | 'late' | 'excused'
  notes?: string | null
  /** Email of the staff member who saved the mark */
  recorded_by: string
  created_at: string
  // Populated by Supabase join on the frontend — not present in backend responses
  students?: Pick<Student, 'full_name' | 'photo_url'> & { class_name?: string | null }
}

/** One mark sent to POST /attendance/bulk. Leave notes out to keep the saved note; '' clears it */
export interface AttendanceMark {
  student_id: string
  date: string
  status: AttendanceRecord['status']
  notes?: string | null
}

export type ClassStatus = 'active' | 'graduated'

/** Age level of a class batch, used to suggest where it moves in a new year. */
export type ClassLevel = 4 | 5 | 6

/** One batch: a class for one academic year (Rose 2026 and Rose 2027 are two rows). */
export interface ClassRoom extends AuditFields {
  id: string
  name: string
  academic_year: string
  status: ClassStatus
  level?: ClassLevel | null
  /** The teacher's staff login, or null when the name was typed. */
  teacher_id?: string | null
  /** Always set: copied from the staff login when teacher_id is. */
  teacher_name: string
  capacity: number
  created_at: string
  // Populated on the backend /classes/:id route and included in list responses
  student_count?: number
  students?: Student[]
}

export interface GalleryItem extends AuditFields {
  id: string
  photo_url: string
  caption?: string
  display_order: number
  is_visible: boolean
  created_at: string
}

export interface Announcement extends AuditFields {
  id: string
  title: string
  body: string
  category: 'general' | 'holiday' | 'event' | 'reminder'
  image_url?: string
  is_pinned: boolean
  expires_at?: string
  created_at: string
}

/** A staff login that can be put in charge of a class batch. */
export interface ClassTeacherOption {
  id: string
  full_name: string
  role_name: string
}

export interface ClassYears {
  /** The year the school is running now. */
  current: string
  /** Every year that has a batch, plus the current one, newest first. */
  years: string[]
}

export type EnrolmentOutcome = 'promoted' | 'transferred' | 'graduated' | 'withdrawn'

/** One stay in one class batch. ended_on null = the student is there now. */
export interface StudentEnrolment {
  id: string
  class_id: string
  class_name: string | null
  academic_year: string | null
  level: ClassLevel | null
  started_on: string
  ended_on: string | null
  outcome: EnrolmentOutcome | null
}

/** Where a closing batch, or one student in it, goes: a keyword or a new-year batch id. */
export interface RolloverPlan {
  class_id: string
  to: string
  exceptions?: { student_id: string; to: string }[]
}

export interface RolloverResult {
  moved: number
  graduated: number
  left: number
  closed: number
}

// Frontend-only
export interface AttendanceSummary {
  present: number
  absent: number
  late: number
  excused: number
}

// ─── Permissions ──────────────────────────────────────────────────────────────
// A role grants view / create / edit / delete per admin module. Superadmin is allowed
// everywhere and is the only role that sees the Permissions module itself.

export const PERMISSION_ACTIONS = ['view', 'create', 'edit', 'delete'] as const
export type PermissionAction = (typeof PERMISSION_ACTIONS)[number]

export const PERMISSION_MODULES = [
  'dashboard',
  'students',
  'medical',
  'portfolio',
  'classes',
  'parents',
  'attendance',
  'daily_reports',
  'incidents',
  'fees',
  'announcements',
  'gallery',
  'art_wall',
  'testimonials',
  'inquiries',
  'careers',
  'settings',
] as const
export type PermissionModule = (typeof PERMISSION_MODULES)[number]

/**
 * The actions each module has screens for; the rest stay off and greyed out. An endpoint whose
 * action is not listed here (e.g. DELETE /daily-reports/:id, which no screen calls) is therefore
 * superadmin-only.
 */
export const MODULE_ACTIONS: Record<PermissionModule, readonly PermissionAction[]> = {
  dashboard: ['view'],
  students: ['view', 'create', 'edit', 'delete'],
  medical: ['view', 'edit'],
  portfolio: ['view', 'create', 'edit'],
  classes: ['view', 'create', 'edit', 'delete'],
  parents: ['view', 'edit', 'delete'],
  attendance: ['view', 'edit'],
  daily_reports: ['view', 'edit'],
  incidents: ['view', 'create', 'edit', 'delete'],
  fees: ['view', 'create', 'edit', 'delete'],
  announcements: ['view', 'create', 'edit', 'delete'],
  gallery: ['view', 'create', 'edit', 'delete'],
  art_wall: ['view', 'create', 'edit', 'delete'],
  testimonials: ['view', 'create', 'edit', 'delete'],
  inquiries: ['view', 'edit'],
  careers: ['view', 'create', 'edit', 'delete'],
  settings: ['view', 'edit'],
}

export type ModuleGrant = Record<PermissionAction, boolean>
export type PermissionMap = Record<PermissionModule, ModuleGrant>

export type SystemRoleKey = 'superadmin' | 'teacher' | 'staff'

export interface Role extends AuditFields {
  id: string
  /** Set on the three built-in roles, null on custom ones. */
  key: SystemRoleKey | null
  name: string
  description: string | null
  is_system: boolean
  created_at: string
  permissions: PermissionMap
  staff_count: number
}

export type StaffStatus = 'active' | 'invited' | 'no_access'

/** A Supabase Auth login merged with its staff_accounts row. */
export interface StaffAccount {
  id: string
  email: string
  full_name: string | null
  role_id: string | null
  role_name: string | null
  status: StaffStatus
  last_sign_in_at: string | null
  created_at: string
}

/** What the signed-in admin may do, from GET /api/access/me. */
export interface StaffAccess {
  role: { id: string; name: string; key: SystemRoleKey | null } | null
  is_superadmin: boolean
  permissions: PermissionMap
}

// ─── Document Numbering ───────────────────────────────────────────────────────
export type SegmentResetBy = 'no_reset' | 'monthly' | 'yearly'

export interface DocumentSegment {
  order: number
  type: 'constant' | 'year' | 'month' | 'serial'
  value?: string
  total_chars?: number
  reset_by?: SegmentResetBy
  start_from?: number
}

export interface DocumentNumberingConfig {
  id: string
  document_type: string
  segments: DocumentSegment[]
  current_serial: number
  last_reset_at: string | null
  updated_at: string
}

// ─── Fees ─────────────────────────────────────────────────────────────────────
export type FeeType = 'tuition' | 'activity' | 'uniform' | 'registration' | 'other'
export type FeeStatus = 'unpaid' | 'partial' | 'paid' | 'waived'

export interface FeePlan extends AuditFields {
  id: string
  name: string
  type: FeeType
  amount: number
  description?: string
  created_at: string
}

export interface FeeRecord extends AuditFields {
  id: string
  student_id: string
  type: FeeType
  description: string
  amount_owed: number
  amount_paid: number
  discount_amount: number
  discount_reason?: string
  receipt_number?: string
  payment_proof_url?: string | null
  status: FeeStatus
  due_date?: string | null
  paid_at?: string | null
  created_at: string
  // Joined from students table via FK; backend flattens classrooms(name) → class_name before returning
  students?: {
    full_name: string
    class_name?: string | null // derived via classrooms join; not a DB column on students
    photo_url?: string
    parent_name?: string
  } | null
}

// Returned by PUT /api/fees/:id/payment — includes the payment amount recorded this call
export type FeePaymentResponse = FeeRecord & { this_payment: number }

export interface FeesSummary {
  total_owed: number
  total_paid: number
  total_outstanding: number
  overdue_count: number
}

// ─── Dashboard Chart Types ────────────────────────────────────────────────────

export interface AttendanceTrendPoint {
  month: string // "YYYY-MM"
  total: number
  present: number
  rate: number // 0–100
}

export interface FeeCollectionTrendPoint {
  month: string // "YYYY-MM"
  owed: number
  collected: number
}

// ─── Testimonials ─────────────────────────────────────────────────────────────
export interface Testimonial extends AuditFields {
  id: string
  parent_name: string
  parent_role?: string
  quote: string
  avatar_url?: string
  display_order: number
  is_visible: boolean
  created_at: string
}

// ─── School Info ──────────────────────────────────────────────────────────────
export type DayKey =
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday'
  | 'saturday'
  | 'sunday'

export interface DayHours {
  open: string // "07:30" or "" (blank = closed)
  close: string // "18:00" or "" (blank = closed)
}

export type OperatingHours = Record<DayKey, DayHours>

export interface SchoolInfo {
  id: string
  school_name: string
  address: string
  phone: string
  email: string
  logo_url: string | null
  updated_at: string
  whatsapp_number: string
  operating_hours: OperatingHours | null
  google_maps_embed_url: string
  facebook_url: string
  instagram_url: string
  principal_name: string
  registration_number: string
  current_academic_year?: string | null
  landing_content: LandingContent | null
}

// ─── Landing Page Content ─────────────────────────────────────────────────────
// School-editable identity for the public landing page. Every text field is
// bilingual; a blank string means "fall back to the built-in default copy".

export interface BilingualText {
  en: string
  ms: string
}

export interface LandingHero {
  tagline: BilingualText
  headline_start: BilingualText
  headline_highlight: BilingualText
  headline_end: BilingualText
  subtitle: BilingualText
  /** Short muted loop shown in the hero blob instead of the first gallery photo. */
  video_url: string | null
}

export interface LandingAbout {
  enabled: boolean
  founded_year: number | null
  story: BilingualText
  approach: BilingualText
  principal_message: BilingualText
  principal_photo_url: string | null
  photo_urls: string[]
}

export type LandingStatsMode = 'live' | 'manual' | 'hidden'

export interface LandingStats {
  mode: LandingStatsMode
  students: number
  staff: number
  classes: number
  rating: number
}

export type LandingFeatureKey = 'learn' | 'safe' | 'arts' | 'play' | 'outdoor' | 'class'

export interface LandingFeatures {
  enabled: LandingFeatureKey[]
}

export interface TeamMember {
  id: string
  name: string
  role: BilingualText
  photo_url: string | null
}

export interface LandingTeam {
  enabled: boolean
  members: TeamMember[]
}

export interface LandingRegistration {
  enabled: boolean
  /** Image of the QR code visitors scan to open the school's own enrolment form. */
  qr_url: string | null
}

export interface LandingContent {
  hero: LandingHero
  about: LandingAbout
  stats: LandingStats
  features: LandingFeatures
  team: LandingTeam
  registration: LandingRegistration
}

export interface PublicStats {
  students: number
  classes: number
}

// ─── Finance Document Report Types ────────────────────────────────────────────
export interface ClassSheetStudentRow {
  student_id: string
  student_name: string
  records: {
    id: string
    description: string
    type: FeeType
    due_date: string | null
    amount_owed: number
    discount_amount: number
    amount_paid: number
    status: FeeStatus
  }[]
}

export interface ClassSheetResponse {
  class_name: string
  month: string
  students: ClassSheetStudentRow[]
  totals: {
    amount_owed: number
    amount_paid: number
    balance: number
  }
}

export interface MonthlyReportByClass {
  class_name: string
  student_count: number
  charged: number
  collected: number
  discount: number
  outstanding: number
  unpaid_count: number
  partial_count: number
}

export interface MonthlyReportByType {
  type: FeeType
  charged: number
  collected: number
  outstanding: number
}

export interface MonthlyReportOutstandingItem {
  student_name: string
  class_name: string
  description: string
  due_date: string | null
  amount_owed: number
  amount_paid: number
  balance: number
}

export interface MonthlyReportResponse {
  month: string
  totals: {
    charged: number
    collected: number
    outstanding: number
    record_count: number
  }
  by_class: MonthlyReportByClass[]
  by_type: MonthlyReportByType[]
  outstanding_accounts: MonthlyReportOutstandingItem[]
}

// ─── Annual Report ────────────────────────────────────────────────────────────
export interface AnnualReportByType {
  type: FeeType
  total_owed: number
  total_paid: number
  total_discounts: number
  outstanding: number
}

export interface AnnualReportResponse {
  year: number
  by_type: AnnualReportByType[]
  totals: {
    total_owed: number
    total_paid: number
    total_discounts: number
    outstanding: number
    record_count: number
    paid_count: number
    overdue_count: number
  }
}

// ─── Art Wall ─────────────────────────────────────────────────────────────────
export interface ArtWallItem extends AuditFields {
  id: string
  photo_url: string
  caption?: string | null
  student_id?: string | null
  /** Copied from the student when picked; kept if the student record goes */
  student_name?: string | null
  artwork_date?: string | null
  display_order: number
  is_visible: boolean
  tilt_angle: number | null // null = auto (getRotation hash); range: -15 to 15
  created_at: string
}

// ─── Parents ──────────────────────────────────────────────────────────────────

export type ParentRelationship = 'parent' | 'guardian' | 'step_parent' | 'other'

export interface Parent extends AuditFields {
  id: string
  full_name: string
  email: string | null
  phone: string
  access_code: string | null
  has_pin?: boolean // only from GET /parents/by-student/:id; the PIN hash never leaves the server
  created_at: string
  // Populated via join in list/detail responses
  children?: ParentChild[]
  children_count?: number
  /** List responses only: names of the linked children, A to Z */
  children_names?: string[]
}

export interface ParentChild {
  id: string
  full_name: string
  class_name: string | null
  /** Academic year of the child's class */
  class_year?: string | null
  status: StudentStatus
  photo_url: string | null
  relationship: ParentRelationship
}

export interface ParentStudent {
  id: string
  parent_id: string
  student_id: string
  relationship: ParentRelationship
  created_at: string
}

// ─── Device Sessions ─────────────────────────────────────────────────────────
export interface DeviceSession {
  id: string
  device_label: string
  is_current: boolean
  expires_at: string
  created_at: string
}

// ─── Parent Portal ────────────────────────────────────────────────────────────

export interface PortalStudent {
  id: string
  full_name: string
  date_of_birth: string
  gender: 'male' | 'female'
  class_name?: string | null
  photo_url?: string
}

export interface PortalParent {
  id: string
  full_name: string
  email: string | null
  phone: string
  children: PortalChild[]
}

export interface PortalChild {
  id: string
  full_name: string
  date_of_birth: string
  gender: 'male' | 'female'
  class_name: string | null
  status: StudentStatus
  photo_url: string | null
  relationship: ParentRelationship
}

export interface DailyReport extends AuditFields {
  id: string
  student_id: string
  report_date: string
  meals_eaten: 'all' | 'most' | 'some' | 'none' | null
  nap_minutes: number | null
  toilet_count: number | null
  mood: 'happy' | 'okay' | 'tired' | 'upset' | null
  activity_note: string | null
  photo_url: string | null
  recorded_by: string | null
  created_at: string
}

export type PortfolioDomain =
  | 'physical'
  | 'cognitive'
  | 'language'
  | 'social_emotional'
  | 'creative'

export interface PortfolioEntry extends AuditFields {
  id: string
  student_id: string
  domain: PortfolioDomain
  observation: string
  photo_url: string | null
  term: string
  recorded_by: string | null
  entry_date: string
  created_at: string
}

export interface PortfolioReport extends AuditFields {
  id?: string
  student_id: string
  term: string
  teacher_comment: string | null
  principal_comment: string | null
  generated_at: string
}

// ─── Inquiries ─────────────────────────────────────────────────────────────────
export type InquiryStatus = 'new' | 'contacted' | 'enrolled' | 'closed'

export interface Inquiry extends AuditFields {
  id: string
  parent_name: string
  child_name: string
  child_age: number
  phone: string
  message?: string
  status: InquiryStatus
  /** The student the enquiry became through Enrol a child; null until then */
  student_id?: string | null
  created_at: string
}

// ─── Enrol a child ────────────────────────────────────────────────────────────
/** POST /api/students/enrol */
export interface EnrolRequest {
  child: {
    full_name: string
    date_of_birth: string
    gender: 'male' | 'female'
    photo_url?: string | null
  }
  parent: { full_name: string; email: string; phone: string; relationship: ParentRelationship }
  class_id: string
  fees: { fee_plan_id: string; due_date: string }[]
  inquiry_id?: string
}

/** What the enrolment saved. problems lists steps that failed after the student was saved */
export interface EnrolResult {
  student: { id: string; full_name: string }
  parent_id: string | null
  fees: { id: string; description: string; type: FeeType; amount_owed: number; due_date: string }[]
  problems: ('parent' | 'fees' | 'inquiry')[]
}

/** GET /api/students/enrol/parent: a live parent with this email, and their children */
export interface EnrolParentMatch {
  id: string
  full_name: string
  phone: string
  children: string[]
}

// ─── Timeline ─────────────────────────────────────────────────────────────────
export type TimelineEventType =
  | 'attendance'
  | 'portfolio'
  | 'artwork'
  | 'fee_payment'
  | 'report_card'
  | 'daily_report'
  | 'incident'

export interface TimelineEvent {
  type: TimelineEventType
  date: string
  title: string
  subtitle?: string
}

// ─── Medical Profiles ────────────────────────────────────────────────────────
export interface Medication {
  name: string
  dosage: string
  frequency: string
}

export interface VaccinationRecord {
  name: string
  date: string
}

export interface EmergencyContact {
  name: string
  relationship: string
  phone: string
  is_primary: boolean
}

export type BloodType = 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-' | 'unknown'

export interface StudentMedical extends AuditFields {
  id: string
  student_id: string
  blood_type: BloodType | null
  allergies: string[]
  medical_conditions: string[]
  medications: Medication[]
  vaccination_records: VaccinationRecord[]
  emergency_contacts: EmergencyContact[]
  doctor_name: string | null
  doctor_phone: string | null
  insurance_info: string | null
  medical_notes: string | null
  created_at: string
}

// ─── Incidents ───────────────────────────────────────────────────────────────
export type IncidentType = 'injury' | 'illness' | 'behavioral' | 'allergic_reaction' | 'other'
export type IncidentSeverity = 'minor' | 'moderate' | 'serious'
export type IncidentStatus = 'open' | 'resolved'

export interface Incident extends AuditFields {
  id: string
  student_id: string
  incident_date: string
  incident_time: string | null
  type: IncidentType
  severity: IncidentSeverity
  location: string | null
  description: string
  action_taken: string
  witnessed_by: string | null
  parent_notified: boolean
  parent_notified_at: string | null
  photo_url: string | null
  follow_up_notes: string | null
  status: IncidentStatus
  recorded_by: string | null
  created_at: string
  // Joined fields from students table (present in list responses)
  students?: {
    full_name: string
    class_name?: string | null
    photo_url?: string
  } | null
}

// ── Careers ──────────────────────────────────────────────────────────────────

export type JobPostingStatus = 'draft' | 'published' | 'closed'
export type JobType = 'full_time' | 'part_time' | 'internship' | 'contract'
export type ApplicationStatus = 'new' | 'reviewed' | 'interviewed' | 'hired' | 'rejected'

export interface JobPosting extends AuditFields {
  id: string
  title: string
  type: JobType
  department?: string | null
  description: string
  requirements?: string | null
  salary_min?: number | null
  salary_max?: number | null
  status: JobPostingStatus
  display_order: number
  created_at: string
}

export interface JobApplication extends AuditFields {
  id: string
  posting_id: string
  applicant_name: string
  email: string
  phone: string
  resume_url?: string | null
  cover_message?: string | null
  status: ApplicationStatus
  created_at: string
  /** Title of the posting it was sent for, joined by the API; null when the posting is gone */
  posting_title?: string | null
}
