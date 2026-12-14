import { lazy, Suspense, type ReactNode } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import { Toaster } from 'sonner'
import { AuthProvider } from '@/hooks/useAuth'
import { ParentAuthProvider } from '@/hooks/useParentAuth'
import { ProtectedRoute } from '@/components/layout/ProtectedRoute'
import PortalProtectedRoute from '@/components/portal/PortalProtectedRoute'
import { AdminLayout } from '@/components/layout/AdminLayout'
import { AdminHome } from '@/components/layout/AdminHome'
import { RequireAccess } from '@/components/layout/RequireAccess'
import { ErrorBoundary } from '@/components/ui/ErrorBoundary'
import { CuteLoader } from '@/components/ui/Skeletons'
import { UpdateBanner } from '@/components/ui/UpdateBanner'
import { ReloadCurtainHandoff } from '@/components/ui/ReloadCurtainHandoff'
// Public pages stay eager — they are the first routes users hit
import { LandingPage } from '@/pages/landing/LandingPage'
import { LoginPage } from '@/pages/LoginPage'
import { NotFoundPage } from '@/pages/NotFoundPage'
// Portal pages — lazy loaded, completely separate from admin routes
const PortalLoginPage = lazy(() => import('@/pages/portal/PortalLoginPage'))
const PortalLayout = lazy(() => import('@/pages/portal/PortalLayout'))
const PortalDashboardPage = lazy(() => import('@/pages/portal/PortalDashboardPage'))
const PortalAttendancePage = lazy(() => import('@/pages/portal/PortalAttendancePage'))
const PortalFeesPage = lazy(() => import('@/pages/portal/PortalFeesPage'))
const PortalAnnouncementsPage = lazy(() => import('@/pages/portal/PortalAnnouncementsPage'))
const PortalDailyReportPage = lazy(() => import('@/pages/portal/PortalDailyReportPage'))
const PortalPortfolioPage = lazy(() => import('@/pages/portal/PortalPortfolioPage'))
const PortalDevicesPage = lazy(() => import('@/pages/portal/PortalDevicesPage'))

// Admin pages are lazy-loaded so they don't bloat the initial bundle
const DashboardPage = lazy(() =>
  import('@/pages/dashboard/DashboardPage').then((m) => ({ default: m.DashboardPage }))
)
const StudentsPage = lazy(() =>
  import('@/pages/students/StudentsPage').then((m) => ({ default: m.StudentsPage }))
)
const StudentProfilePage = lazy(() =>
  import('@/pages/student-profile/StudentProfilePage').then((m) => ({
    default: m.StudentProfilePage,
  }))
)
const EnrolPage = lazy(() =>
  import('@/pages/enrol/EnrolPage').then((m) => ({ default: m.EnrolPage }))
)
const StudentFormPage = lazy(() =>
  import('@/pages/student-form/StudentFormPage').then((m) => ({ default: m.StudentFormPage }))
)
const AttendancePage = lazy(() =>
  import('@/pages/attendance/AttendancePage').then((m) => ({ default: m.AttendancePage }))
)
const ClassesPage = lazy(() =>
  import('@/pages/classes/ClassesPage').then((m) => ({ default: m.ClassesPage }))
)
const ClassFormPage = lazy(() =>
  import('@/pages/class-form/ClassFormPage').then((m) => ({ default: m.ClassFormPage }))
)
const ClassRolloverPage = lazy(() =>
  import('@/pages/class-rollover/ClassRolloverPage').then((m) => ({
    default: m.ClassRolloverPage,
  }))
)
const GalleryPage = lazy(() =>
  import('@/pages/gallery/GalleryPage').then((m) => ({ default: m.GalleryPage }))
)
const GalleryFormPage = lazy(() =>
  import('@/pages/gallery-form/GalleryFormPage').then((m) => ({ default: m.GalleryFormPage }))
)
const AnnouncementsPage = lazy(() =>
  import('@/pages/announcements/AnnouncementsPage').then((m) => ({
    default: m.AnnouncementsPage,
  }))
)
const SettingsPage = lazy(() =>
  import('@/pages/settings/SettingsPage').then((m) => ({ default: m.SettingsPage }))
)
const FeesPage = lazy(() => import('@/pages/fees/FeesPage').then((m) => ({ default: m.FeesPage })))
const FeeFormPage = lazy(() =>
  import('@/pages/fee-form/FeeFormPage').then((m) => ({ default: m.FeeFormPage }))
)
const FeePlansPage = lazy(() =>
  import('@/pages/fee-plans/FeePlansPage').then((m) => ({ default: m.FeePlansPage }))
)
const FeePlanFormPage = lazy(() =>
  import('@/pages/fee-plan-form/FeePlanFormPage').then((m) => ({ default: m.FeePlanFormPage }))
)
const FeeStatementPage = lazy(() =>
  import('@/pages/FeeStatementPage').then((m) => ({ default: m.FeeStatementPage }))
)
const AnnualReportPage = lazy(() =>
  import('@/pages/AnnualReportPage').then((m) => ({ default: m.AnnualReportPage }))
)
const TestimonialFormPage = lazy(() =>
  import('@/pages/testimonial-form/TestimonialFormPage').then((m) => ({
    default: m.TestimonialFormPage,
  }))
)
const TestimonialsPage = lazy(() =>
  import('@/pages/testimonials/TestimonialsPage').then((m) => ({ default: m.TestimonialsPage }))
)
const ArtWallPage = lazy(() =>
  import('@/pages/art-wall/ArtWallPage').then((m) => ({ default: m.ArtWallPage }))
)
const ArtWallFormPage = lazy(() =>
  import('@/pages/art-wall-form/ArtWallFormPage').then((m) => ({ default: m.ArtWallFormPage }))
)
const InquiriesPage = lazy(() =>
  import('@/pages/inquiries/InquiriesPage').then((m) => ({ default: m.InquiriesPage }))
)
const InquiryFormPage = lazy(() =>
  import('@/pages/inquiry-form/InquiryFormPage').then((m) => ({ default: m.InquiryFormPage }))
)
const ParentsPage = lazy(() =>
  import('@/pages/parents/ParentsPage').then((m) => ({ default: m.ParentsPage }))
)
const ParentFormPage = lazy(() =>
  import('@/pages/parent-form/ParentFormPage').then((m) => ({ default: m.ParentFormPage }))
)
const DailyReportsPage = lazy(() =>
  import('@/pages/daily-reports/DailyReportsPage').then((m) => ({ default: m.DailyReportsPage }))
)
const PortfolioReportPage = lazy(() =>
  import('@/pages/portfolio/PortfolioReportPage').then((m) => ({ default: m.PortfolioReportPage }))
)
const IncidentsPage = lazy(() =>
  import('@/pages/incidents/IncidentsPage').then((m) => ({ default: m.IncidentsPage }))
)
const AnnouncementFormPage = lazy(() =>
  import('@/pages/announcement-form/AnnouncementFormPage').then((m) => ({
    default: m.AnnouncementFormPage,
  }))
)
const IncidentFormPage = lazy(() =>
  import('@/pages/incident-form/IncidentFormPage').then((m) => ({ default: m.IncidentFormPage }))
)
const CareersPage = lazy(() =>
  import('@/pages/careers/CareersPage').then((m) => ({ default: m.CareersPage }))
)
const JobPostingFormPage = lazy(() =>
  import('@/pages/careers-form/JobPostingFormPage').then((m) => ({
    default: m.JobPostingFormPage,
  }))
)
const JobApplicationsPage = lazy(() =>
  import('@/pages/job-applications/JobApplicationsPage').then((m) => ({
    default: m.JobApplicationsPage,
  }))
)
const JobApplicationFormPage = lazy(() =>
  import('@/pages/job-application-form/JobApplicationFormPage').then((m) => ({
    default: m.JobApplicationFormPage,
  }))
)
const PermissionsPage = lazy(() =>
  import('@/pages/permissions/PermissionsPage').then((m) => ({ default: m.PermissionsPage }))
)
const RolesPage = lazy(() =>
  import('@/pages/roles/RolesPage').then((m) => ({ default: m.RolesPage }))
)
const RoleFormPage = lazy(() =>
  import('@/pages/role-form/RoleFormPage').then((m) => ({ default: m.RoleFormPage }))
)
const StaffFormPage = lazy(() =>
  import('@/pages/staff-form/StaffFormPage').then((m) => ({ default: m.StaffFormPage }))
)
const SetPasswordPage = lazy(() =>
  import('@/pages/SetPasswordPage').then((m) => ({ default: m.SetPasswordPage }))
)
const PortalMedicalPage = lazy(() => import('@/pages/portal/PortalMedicalPage'))
const PortalIncidentsPage = lazy(() => import('@/pages/portal/PortalIncidentsPage'))

type Guard = Omit<Parameters<typeof RequireAccess>[0], 'children'>
const SUPERADMIN: Guard = { superadmin: true }

/** An admin page behind its error boundary, lazy loader and role check. */
function adminPage(page: ReactNode, guard: Guard) {
  return (
    <ErrorBoundary>
      <Suspense fallback={<CuteLoader />}>
        <RequireAccess {...guard}>{page}</RequireAccess>
      </Suspense>
    </ErrorBoundary>
  )
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000, // 30s fresh — avoid refetching on tab switch
      gcTime: 5 * 60 * 1000, // 5min cache garbage collection
      refetchOnWindowFocus: false, // don't refetch just because user switched tabs
    },
  },
})

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ParentAuthProvider>
          <BrowserRouter>
            <Routes>
              {/* Public */}
              <Route path="/" element={<LandingPage />} />
              <Route path="/admin/login" element={<LoginPage />} />
              <Route
                path="/admin/set-password"
                element={
                  <Suspense fallback={<CuteLoader />}>
                    <SetPasswordPage />
                  </Suspense>
                }
              />

              {/* Parent portal — completely separate auth branch */}
              <Route
                path="/portal/login"
                element={
                  <Suspense fallback={<CuteLoader />}>
                    <PortalLoginPage />
                  </Suspense>
                }
              />
              <Route element={<PortalProtectedRoute />}>
                <Route
                  path="/portal"
                  element={
                    <Suspense fallback={<CuteLoader />}>
                      <PortalLayout />
                    </Suspense>
                  }
                >
                  <Route
                    index
                    element={
                      <Suspense fallback={<CuteLoader />}>
                        <PortalDashboardPage />
                      </Suspense>
                    }
                  />
                  <Route
                    path="attendance"
                    element={
                      <Suspense fallback={<CuteLoader />}>
                        <PortalAttendancePage />
                      </Suspense>
                    }
                  />
                  <Route
                    path="fees"
                    element={
                      <Suspense fallback={<CuteLoader />}>
                        <PortalFeesPage />
                      </Suspense>
                    }
                  />
                  <Route
                    path="announcements"
                    element={
                      <Suspense fallback={<CuteLoader />}>
                        <PortalAnnouncementsPage />
                      </Suspense>
                    }
                  />
                  <Route
                    path="daily-reports"
                    element={
                      <Suspense fallback={<CuteLoader />}>
                        <PortalDailyReportPage />
                      </Suspense>
                    }
                  />
                  <Route
                    path="portfolio"
                    element={
                      <Suspense fallback={<CuteLoader />}>
                        <PortalPortfolioPage />
                      </Suspense>
                    }
                  />
                  <Route
                    path="medical"
                    element={
                      <Suspense fallback={<CuteLoader />}>
                        <PortalMedicalPage />
                      </Suspense>
                    }
                  />
                  <Route
                    path="incidents"
                    element={
                      <Suspense fallback={<CuteLoader />}>
                        <PortalIncidentsPage />
                      </Suspense>
                    }
                  />
                  <Route
                    path="devices"
                    element={
                      <Suspense fallback={<CuteLoader />}>
                        <PortalDevicesPage />
                      </Suspense>
                    }
                  />
                </Route>
              </Route>

              {/* Protected admin routes: each page checks its role's grant (RequireAccess) */}
              <Route
                path="/admin"
                element={
                  <ProtectedRoute>
                    <AdminLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<AdminHome />} />
                <Route
                  path="dashboard"
                  element={adminPage(<DashboardPage />, { module: 'dashboard' })}
                />
                <Route
                  path="students"
                  element={adminPage(<StudentsPage />, { module: 'students' })}
                />
                <Route
                  path="students/new"
                  element={adminPage(<StudentFormPage />, { module: 'students', action: 'create' })}
                />
                <Route
                  path="students/enrol"
                  element={adminPage(<EnrolPage />, { module: 'students', action: 'create' })}
                />
                <Route
                  path="students/:id/edit"
                  element={adminPage(<StudentFormPage />, { module: 'students', action: 'edit' })}
                />
                <Route
                  path="students/:id"
                  element={adminPage(<StudentProfilePage />, { module: 'students' })}
                />
                <Route
                  path="students/:id/portfolio/:term"
                  element={adminPage(<PortfolioReportPage />, { module: 'portfolio' })}
                />
                <Route
                  path="attendance"
                  element={adminPage(<AttendancePage />, { module: 'attendance' })}
                />
                <Route path="classes" element={adminPage(<ClassesPage />, { module: 'classes' })} />
                <Route
                  path="classes/new"
                  element={adminPage(<ClassFormPage />, { module: 'classes', action: 'create' })}
                />
                <Route
                  path="classes/:id/edit"
                  element={adminPage(<ClassFormPage />, { module: 'classes', action: 'edit' })}
                />
                <Route
                  path="classes/new-year"
                  element={adminPage(<ClassRolloverPage />, { module: 'classes', action: 'edit' })}
                />
                <Route path="gallery" element={adminPage(<GalleryPage />, { module: 'gallery' })} />
                <Route
                  path="gallery/new"
                  element={adminPage(<GalleryFormPage />, { module: 'gallery', action: 'create' })}
                />
                <Route
                  path="gallery/:id/edit"
                  element={adminPage(<GalleryFormPage />, { module: 'gallery', action: 'edit' })}
                />
                <Route
                  path="art-wall"
                  element={adminPage(<ArtWallPage />, { module: 'art_wall' })}
                />
                <Route
                  path="art-wall/new"
                  element={adminPage(<ArtWallFormPage />, { module: 'art_wall', action: 'create' })}
                />
                <Route
                  path="art-wall/:id/edit"
                  element={adminPage(<ArtWallFormPage />, { module: 'art_wall', action: 'edit' })}
                />
                <Route
                  path="announcements"
                  element={adminPage(<AnnouncementsPage />, { module: 'announcements' })}
                />
                <Route
                  path="announcements/new"
                  element={adminPage(<AnnouncementFormPage />, {
                    module: 'announcements',
                    action: 'create',
                  })}
                />
                <Route
                  path="announcements/:id/edit"
                  element={adminPage(<AnnouncementFormPage />, {
                    module: 'announcements',
                    action: 'edit',
                  })}
                />
                <Route path="fees" element={adminPage(<FeesPage />, { module: 'fees' })} />
                <Route
                  path="fees/new"
                  element={adminPage(<FeeFormPage />, { module: 'fees', action: 'create' })}
                />
                <Route
                  path="fees/:id/edit"
                  element={adminPage(<FeeFormPage />, { module: 'fees', action: 'edit' })}
                />
                <Route
                  path="fees/statement/:studentId"
                  element={adminPage(<FeeStatementPage />, { module: 'fees' })}
                />
                <Route
                  path="fees/annual-report"
                  element={adminPage(<AnnualReportPage />, { module: 'fees' })}
                />
                <Route path="fee-plans" element={adminPage(<FeePlansPage />, { module: 'fees' })} />
                <Route
                  path="fee-plans/new"
                  element={adminPage(<FeePlanFormPage />, { module: 'fees', action: 'create' })}
                />
                <Route
                  path="fee-plans/:id/edit"
                  element={adminPage(<FeePlanFormPage />, { module: 'fees', action: 'edit' })}
                />
                <Route
                  path="testimonials"
                  element={adminPage(<TestimonialsPage />, { module: 'testimonials' })}
                />
                <Route
                  path="testimonials/new"
                  element={adminPage(<TestimonialFormPage />, {
                    module: 'testimonials',
                    action: 'create',
                  })}
                />
                <Route
                  path="testimonials/:id/edit"
                  element={adminPage(<TestimonialFormPage />, {
                    module: 'testimonials',
                    action: 'edit',
                  })}
                />
                <Route
                  path="inquiries"
                  element={adminPage(<InquiriesPage />, { module: 'inquiries' })}
                />
                <Route
                  path="inquiries/new"
                  element={adminPage(<InquiryFormPage />, {
                    module: 'inquiries',
                    action: 'create',
                  })}
                />
                <Route
                  path="inquiries/:id/edit"
                  element={adminPage(<InquiryFormPage />, { module: 'inquiries', action: 'edit' })}
                />
                <Route path="parents" element={adminPage(<ParentsPage />, { module: 'parents' })} />
                <Route
                  path="parents/new"
                  element={adminPage(<ParentFormPage />, { module: 'parents', action: 'create' })}
                />
                <Route
                  path="parents/:id/edit"
                  element={adminPage(<ParentFormPage />, { module: 'parents', action: 'edit' })}
                />
                <Route
                  path="daily-reports"
                  element={adminPage(<DailyReportsPage />, { module: 'daily_reports' })}
                />
                <Route
                  path="incidents"
                  element={adminPage(<IncidentsPage />, { module: 'incidents' })}
                />
                <Route
                  path="incidents/new"
                  element={adminPage(<IncidentFormPage />, {
                    module: 'incidents',
                    action: 'create',
                  })}
                />
                <Route
                  path="incidents/:id/edit"
                  element={adminPage(<IncidentFormPage />, { module: 'incidents', action: 'edit' })}
                />
                <Route path="careers" element={adminPage(<CareersPage />, { module: 'careers' })} />
                <Route
                  path="careers/new"
                  element={adminPage(<JobPostingFormPage />, {
                    module: 'careers',
                    action: 'create',
                  })}
                />
                <Route
                  path="careers/:id/edit"
                  element={adminPage(<JobPostingFormPage />, { module: 'careers', action: 'edit' })}
                />
                <Route
                  path="careers/applications"
                  element={adminPage(<JobApplicationsPage />, { module: 'careers' })}
                />
                <Route
                  path="careers/applications/:id/edit"
                  element={adminPage(<JobApplicationFormPage />, {
                    module: 'careers',
                    action: 'edit',
                  })}
                />
                <Route path="settings" element={adminPage(<SettingsPage />, {})} />
                <Route path="permissions" element={adminPage(<PermissionsPage />, SUPERADMIN)} />
                <Route
                  path="permissions/staff/new"
                  element={adminPage(<StaffFormPage />, SUPERADMIN)}
                />
                <Route
                  path="permissions/staff/:id/edit"
                  element={adminPage(<StaffFormPage />, SUPERADMIN)}
                />
                <Route path="roles" element={adminPage(<RolesPage />, SUPERADMIN)} />
                <Route path="roles/new" element={adminPage(<RoleFormPage />, SUPERADMIN)} />
                <Route path="roles/:id/edit" element={adminPage(<RoleFormPage />, SUPERADMIN)} />
              </Route>

              {/* Catch all */}
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </BrowserRouter>
        </ParentAuthProvider>
      </AuthProvider>

      <Toaster
        position="bottom-right"
        richColors
        duration={3000}
        toastOptions={{ className: 'font-sans text-sm' }}
      />
      {/* New-build banner — one instance for every page, public and private */}
      <UpdateBanner />
      {/* Lifts the reload curtain the previous build left down (landing page only) */}
      <ReloadCurtainHandoff />
      {/* Devtools only in development */}
      <ReactQueryDevtools initialIsOpen={false} />
    </QueryClientProvider>
  )
}
