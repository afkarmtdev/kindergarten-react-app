import { describe, test, expect, beforeEach, vi, afterEach } from 'vitest'
import { useStudentsStore } from './studentsStore'
import { useClassesStore } from './classesStore'
import { useParentsStore } from './parentsStore'
import { useGalleryStore } from './galleryStore'
import { useAnnouncementsStore } from './announcementsStore'
import { useFeesStore } from './feesStore'
import { useFeePlansStore } from './feePlansStore'
import { useTestimonialsStore } from './testimonialsStore'
import { useAttendanceStore } from './attendanceStore'
import { useInquiriesStore } from './inquiriesStore'
import { useIncidentsStore } from './incidentsStore'
import { useCareersStore } from './careersStore'
import { useJobApplicationsStore } from './jobApplicationsStore'
import { useDailyReportsStore } from './dailyReportsStore'
import { useArtWallStore } from './artWallStore'
import { usePermissionsStore } from './permissionsStore'

// ═════════════════════════════════════════════════════════════════════════════
// studentsStore — page, search, 2 filters, modal
// ═════════════════════════════════════════════════════════════════════════════

describe('studentsStore', () => {
  beforeEach(() => useStudentsStore.getState().reset())

  test('defaults: page 1, empty search/filters, statusFilter active, modal closed', () => {
    const s = useStudentsStore.getState()
    expect(s.page).toBe(1)
    expect(s.search).toBe('')
    expect(s.classFilter).toBe('')
    expect(s.genderFilter).toBe('')
    expect(s.statusFilter).toBe('active')
    expect(s.isModalOpen).toBe(false)
    expect(s.editingId).toBeNull()
  })

  test('setSearch resets page to 1', () => {
    useStudentsStore.getState().setPage(5)
    useStudentsStore.getState().setSearch('Ali')
    const s = useStudentsStore.getState()
    expect(s.search).toBe('Ali')
    expect(s.page).toBe(1)
  })

  test('setClassFilter resets page to 1', () => {
    useStudentsStore.getState().setPage(3)
    useStudentsStore.getState().setClassFilter('Rose')
    const s = useStudentsStore.getState()
    expect(s.classFilter).toBe('Rose')
    expect(s.page).toBe(1)
  })

  test('setGenderFilter resets page to 1', () => {
    useStudentsStore.getState().setPage(3)
    useStudentsStore.getState().setGenderFilter('male')
    const s = useStudentsStore.getState()
    expect(s.genderFilter).toBe('male')
    expect(s.page).toBe(1)
  })

  test('setStatusFilter resets page to 1', () => {
    useStudentsStore.getState().setPage(3)
    useStudentsStore.getState().setStatusFilter('graduated')
    const s = useStudentsStore.getState()
    expect(s.statusFilter).toBe('graduated')
    expect(s.page).toBe(1)
  })

  test('statusFilter defaults to active', () => {
    useStudentsStore.getState().setStatusFilter('graduated')
    useStudentsStore.getState().reset()
    expect(useStudentsStore.getState().statusFilter).toBe('active')
  })

  test('sort defaults to name A-Z; setSort resets page to 1', () => {
    expect(useStudentsStore.getState().sort).toBe('full_name')
    expect(useStudentsStore.getState().order).toBe('asc')
    useStudentsStore.getState().setPage(4)
    useStudentsStore.getState().setSort('created_at', 'desc')
    const s = useStudentsStore.getState()
    expect(s.sort).toBe('created_at')
    expect(s.order).toBe('desc')
    expect(s.page).toBe(1)
  })

  test('setPage preserves search and filters', () => {
    useStudentsStore.getState().setSearch('test')
    useStudentsStore.getState().setClassFilter('Rose')
    useStudentsStore.getState().setPage(4)
    const s = useStudentsStore.getState()
    expect(s.page).toBe(4)
    expect(s.search).toBe('test')
    expect(s.classFilter).toBe('Rose')
  })

  test('openModal without id — add mode', () => {
    useStudentsStore.getState().openModal()
    const s = useStudentsStore.getState()
    expect(s.isModalOpen).toBe(true)
    expect(s.editingId).toBeNull()
  })

  test('openModal with id — edit mode', () => {
    useStudentsStore.getState().openModal('abc-123')
    const s = useStudentsStore.getState()
    expect(s.isModalOpen).toBe(true)
    expect(s.editingId).toBe('abc-123')
  })

  test('closeModal clears editingId', () => {
    useStudentsStore.getState().openModal('abc-123')
    useStudentsStore.getState().closeModal()
    const s = useStudentsStore.getState()
    expect(s.isModalOpen).toBe(false)
    expect(s.editingId).toBeNull()
  })

  test('reset returns to initial state', () => {
    useStudentsStore.getState().setPage(5)
    useStudentsStore.getState().setSearch('test')
    useStudentsStore.getState().setClassFilter('Rose')
    useStudentsStore.getState().openModal('xyz')
    useStudentsStore.getState().reset()
    const s = useStudentsStore.getState()
    expect(s.page).toBe(1)
    expect(s.search).toBe('')
    expect(s.classFilter).toBe('')
    expect(s.isModalOpen).toBe(false)
    expect(s.editingId).toBeNull()
  })
})

// ═════════════════════════════════════════════════════════════════════════════
// classesStore — page, search, modal
// ═════════════════════════════════════════════════════════════════════════════

describe('classesStore', () => {
  beforeEach(() => useClassesStore.getState().reset())

  test('defaults: page 1, empty search, statusFilter active, modal closed', () => {
    const s = useClassesStore.getState()
    expect(s.page).toBe(1)
    expect(s.search).toBe('')
    expect(s.statusFilter).toBe('active')
    expect(s.isModalOpen).toBe(false)
    expect(s.editingId).toBeNull()
  })

  test('setStatusFilter resets page to 1', () => {
    useClassesStore.getState().setPage(3)
    useClassesStore.getState().setStatusFilter('graduated')
    const s = useClassesStore.getState()
    expect(s.statusFilter).toBe('graduated')
    expect(s.page).toBe(1)
  })

  test('statusFilter defaults to active on reset', () => {
    useClassesStore.getState().setStatusFilter('graduated')
    useClassesStore.getState().reset()
    expect(useClassesStore.getState().statusFilter).toBe('active')
  })

  test('follows the current year until one is picked; picking sets the status too', () => {
    expect(useClassesStore.getState().yearFilter).toBeNull()
    useClassesStore.getState().setPage(4)
    useClassesStore.getState().setYearFilter('2025', '')
    const s = useClassesStore.getState()
    expect(s.yearFilter).toBe('2025')
    expect(s.statusFilter).toBe('')
    expect(s.page).toBe(1)
  })

  test('sorts by name and setSort resets page to 1', () => {
    expect(useClassesStore.getState().sort).toBe('name')
    expect(useClassesStore.getState().order).toBe('asc')
    useClassesStore.getState().setPage(3)
    useClassesStore.getState().setSort('capacity', 'desc')
    const s = useClassesStore.getState()
    expect(s.sort).toBe('capacity')
    expect(s.order).toBe('desc')
    expect(s.page).toBe(1)
  })

  test('setSearch resets page to 1', () => {
    useClassesStore.getState().setPage(3)
    useClassesStore.getState().setSearch('Rose')
    expect(useClassesStore.getState().page).toBe(1)
  })

  test('openModal with id, closeModal clears', () => {
    useClassesStore.getState().openModal('c-1')
    expect(useClassesStore.getState().editingId).toBe('c-1')
    useClassesStore.getState().closeModal()
    expect(useClassesStore.getState().isModalOpen).toBe(false)
    expect(useClassesStore.getState().editingId).toBeNull()
  })

  test('reset returns to initial state', () => {
    useClassesStore.getState().setPage(2)
    useClassesStore.getState().openModal('c-1')
    useClassesStore.getState().reset()
    const s = useClassesStore.getState()
    expect(s.page).toBe(1)
    expect(s.isModalOpen).toBe(false)
  })
})

// ═════════════════════════════════════════════════════════════════════════════
// parentsStore — page, search, portal filter, sort
// ═════════════════════════════════════════════════════════════════════════════

describe('parentsStore', () => {
  beforeEach(() => useParentsStore.getState().reset())

  test('defaults: page 1, no search or filter, sorted by name A-Z', () => {
    expect(useParentsStore.getState()).toMatchObject({
      page: 1,
      search: '',
      portalFilter: '',
      sort: 'full_name',
      order: 'asc',
    })
  })

  test('search, portal filter and sort each reset page to 1', () => {
    const s = useParentsStore.getState()
    s.setPage(3)
    s.setSearch('aminah')
    expect(useParentsStore.getState().page).toBe(1)
    s.setPage(3)
    s.setPortalFilter('no')
    expect(useParentsStore.getState().page).toBe(1)
    s.setPage(3)
    s.setSort('created_at', 'desc')
    expect(useParentsStore.getState()).toMatchObject({
      page: 1,
      search: 'aminah',
      portalFilter: 'no',
      sort: 'created_at',
      order: 'desc',
    })
  })

  test('setPage keeps the search and filter', () => {
    const s = useParentsStore.getState()
    s.setSearch('aminah')
    s.setPortalFilter('yes')
    s.setPage(4)
    expect(useParentsStore.getState()).toMatchObject({
      page: 4,
      search: 'aminah',
      portalFilter: 'yes',
    })
  })
})

// ═════════════════════════════════════════════════════════════════════════════
// announcementsStore — page, search, category and state filters, sort
// ═════════════════════════════════════════════════════════════════════════════

describe('announcementsStore', () => {
  beforeEach(() => useAnnouncementsStore.getState().reset())

  test('defaults: page 1, empty search and filters', () => {
    const s = useAnnouncementsStore.getState()
    expect(s.page).toBe(1)
    expect(s.search).toBe('')
    expect(s.categoryFilter).toBe('')
    expect(s.stateFilter).toBe('')
  })

  test('sorts pinned first; setSort resets page to 1', () => {
    expect(useAnnouncementsStore.getState()).toMatchObject({ sort: 'is_pinned', order: 'desc' })
    useAnnouncementsStore.getState().setPage(3)
    useAnnouncementsStore.getState().setSort('created_at', 'asc')
    expect(useAnnouncementsStore.getState()).toMatchObject({
      sort: 'created_at',
      order: 'asc',
      page: 1,
    })
  })

  test('setStateFilter resets page to 1', () => {
    useAnnouncementsStore.getState().setPage(2)
    useAnnouncementsStore.getState().setStateFilter('expired')
    const s = useAnnouncementsStore.getState()
    expect(s.stateFilter).toBe('expired')
    expect(s.page).toBe(1)
  })

  test('setSearch resets page to 1', () => {
    useAnnouncementsStore.getState().setPage(4)
    useAnnouncementsStore.getState().setSearch('holiday')
    expect(useAnnouncementsStore.getState().page).toBe(1)
  })

  test('setCategoryFilter resets page to 1', () => {
    useAnnouncementsStore.getState().setPage(3)
    useAnnouncementsStore.getState().setCategoryFilter('event')
    const s = useAnnouncementsStore.getState()
    expect(s.categoryFilter).toBe('event')
    expect(s.page).toBe(1)
  })
})

// ═════════════════════════════════════════════════════════════════════════════
// feesStore — page, search, 3 filters
// ═════════════════════════════════════════════════════════════════════════════

describe('feesStore', () => {
  beforeEach(() => {
    useFeesStore.setState({
      page: 1,
      search: '',
      statusFilter: '',
      monthFilter: '',
      classFilter: '',
    })
  })

  test('setSearch resets page to 1', () => {
    useFeesStore.getState().setPage(5)
    useFeesStore.getState().setSearch('Ali')
    expect(useFeesStore.getState().page).toBe(1)
  })

  test('setStatusFilter resets page to 1', () => {
    useFeesStore.getState().setPage(3)
    useFeesStore.getState().setStatusFilter('unpaid')
    const s = useFeesStore.getState()
    expect(s.statusFilter).toBe('unpaid')
    expect(s.page).toBe(1)
  })

  test('setMonthFilter resets page to 1', () => {
    useFeesStore.getState().setPage(2)
    useFeesStore.getState().setMonthFilter('2025-06')
    const s = useFeesStore.getState()
    expect(s.monthFilter).toBe('2025-06')
    expect(s.page).toBe(1)
  })

  test('setClassFilter resets page to 1', () => {
    useFeesStore.getState().setPage(4)
    useFeesStore.getState().setClassFilter('Rose')
    const s = useFeesStore.getState()
    expect(s.classFilter).toBe('Rose')
    expect(s.page).toBe(1)
  })

  test('sorts by due date, newest first; setSort resets page to 1', () => {
    useFeesStore.getState().reset()
    expect(useFeesStore.getState()).toMatchObject({ sort: 'due_date', order: 'desc' })
    useFeesStore.getState().setPage(4)
    useFeesStore.getState().setSort('amount_owed', 'asc')
    expect(useFeesStore.getState()).toMatchObject({ sort: 'amount_owed', order: 'asc', page: 1 })
    useFeesStore.getState().reset()
  })

  test('setPage preserves all filters', () => {
    useFeesStore.getState().setSearch('Ali')
    useFeesStore.getState().setStatusFilter('paid')
    useFeesStore.getState().setMonthFilter('2025-03')
    useFeesStore.getState().setClassFilter('Rose')
    useFeesStore.getState().setPage(3)
    const s = useFeesStore.getState()
    expect(s.page).toBe(3)
    expect(s.search).toBe('Ali')
    expect(s.statusFilter).toBe('paid')
    expect(s.monthFilter).toBe('2025-03')
    expect(s.classFilter).toBe('Rose')
  })
})

// ═════════════════════════════════════════════════════════════════════════════
// Simple stores — page + search only (gallery, feePlans, testimonials)
// ═════════════════════════════════════════════════════════════════════════════

describe('galleryStore', () => {
  beforeEach(() => useGalleryStore.getState().reset())

  test('defaults: page 1, everything shown, website order', () => {
    expect(useGalleryStore.getState()).toMatchObject({
      page: 1,
      search: '',
      visibilityFilter: '',
      sort: 'display_order',
      order: 'asc',
    })
  })

  test('setVisibilityFilter and setSort reset page to 1', () => {
    useGalleryStore.getState().setPage(3)
    useGalleryStore.getState().setVisibilityFilter('hidden')
    expect(useGalleryStore.getState()).toMatchObject({ visibilityFilter: 'hidden', page: 1 })
    useGalleryStore.getState().setPage(2)
    useGalleryStore.getState().setSort('caption', 'desc')
    expect(useGalleryStore.getState()).toMatchObject({ sort: 'caption', order: 'desc', page: 1 })
  })

  test('setSearch resets page to 1', () => {
    useGalleryStore.getState().setPage(3)
    useGalleryStore.getState().setSearch('event')
    const s = useGalleryStore.getState()
    expect(s.search).toBe('event')
    expect(s.page).toBe(1)
  })

  test('reset returns to initial state', () => {
    useGalleryStore.getState().setPage(5)
    useGalleryStore.getState().setSearch('photo')
    useGalleryStore.getState().setVisibilityFilter('shown')
    useGalleryStore.getState().setSort('created_at', 'desc')
    useGalleryStore.getState().reset()
    expect(useGalleryStore.getState()).toMatchObject({
      page: 1,
      search: '',
      visibilityFilter: '',
      sort: 'display_order',
    })
  })
})

describe('feePlansStore', () => {
  beforeEach(() => useFeePlansStore.getState().reset())

  test('newest first by default; type filter and sort reset page to 1', () => {
    expect(useFeePlansStore.getState()).toMatchObject({ sort: 'created_at', order: 'desc' })
    useFeePlansStore.getState().setPage(3)
    useFeePlansStore.getState().setTypeFilter('uniform')
    expect(useFeePlansStore.getState()).toMatchObject({ typeFilter: 'uniform', page: 1 })
    useFeePlansStore.getState().setPage(3)
    useFeePlansStore.getState().setSort('amount', 'asc')
    expect(useFeePlansStore.getState()).toMatchObject({ sort: 'amount', order: 'asc', page: 1 })
  })

  test('setSearch resets page to 1', () => {
    useFeePlansStore.getState().setPage(2)
    useFeePlansStore.getState().setSearch('tuition')
    expect(useFeePlansStore.getState().page).toBe(1)
    expect(useFeePlansStore.getState().search).toBe('tuition')
  })
})

describe('testimonialsStore', () => {
  beforeEach(() => useTestimonialsStore.getState().reset())

  test('defaults: page 1, everything shown, website order', () => {
    expect(useTestimonialsStore.getState()).toMatchObject({
      page: 1,
      search: '',
      visibilityFilter: '',
      sort: 'display_order',
      order: 'asc',
    })
  })

  test('setVisibilityFilter and setSort reset page to 1', () => {
    useTestimonialsStore.getState().setPage(3)
    useTestimonialsStore.getState().setVisibilityFilter('hidden')
    expect(useTestimonialsStore.getState()).toMatchObject({ visibilityFilter: 'hidden', page: 1 })
    useTestimonialsStore.getState().setPage(2)
    useTestimonialsStore.getState().setSort('created_at', 'desc')
    expect(useTestimonialsStore.getState()).toMatchObject({
      sort: 'created_at',
      order: 'desc',
      page: 1,
    })
  })

  test('setSearch resets page to 1', () => {
    useTestimonialsStore.getState().setPage(2)
    useTestimonialsStore.getState().setSearch('Siti')
    expect(useTestimonialsStore.getState().page).toBe(1)
    expect(useTestimonialsStore.getState().search).toBe('Siti')
  })
})

describe('inquiriesStore', () => {
  beforeEach(() => useInquiriesStore.getState().clearFilters())

  test('defaults: page 1, empty search/filters', () => {
    const s = useInquiriesStore.getState()
    expect(s.page).toBe(1)
    expect(s.search).toBe('')
    expect(s.statusFilter).toBe('')
    expect(s.dateFrom).toBe('')
    expect(s.dateTo).toBe('')
  })

  test('setSearch resets page to 1', () => {
    useInquiriesStore.getState().setPage(3)
    useInquiriesStore.getState().setSearch('Ahmad')
    const s = useInquiriesStore.getState()
    expect(s.search).toBe('Ahmad')
    expect(s.page).toBe(1)
  })

  test('setStatusFilter resets page to 1', () => {
    useInquiriesStore.getState().setPage(3)
    useInquiriesStore.getState().setStatusFilter('contacted')
    const s = useInquiriesStore.getState()
    expect(s.statusFilter).toBe('contacted')
    expect(s.page).toBe(1)
  })

  test('setDateFrom resets page to 1', () => {
    useInquiriesStore.getState().setPage(2)
    useInquiriesStore.getState().setDateFrom('2026-01-01')
    const s = useInquiriesStore.getState()
    expect(s.dateFrom).toBe('2026-01-01')
    expect(s.page).toBe(1)
  })

  test('setDateTo resets page to 1', () => {
    useInquiriesStore.getState().setPage(2)
    useInquiriesStore.getState().setDateTo('2026-12-31')
    const s = useInquiriesStore.getState()
    expect(s.dateTo).toBe('2026-12-31')
    expect(s.page).toBe(1)
  })

  test('setPage preserves all filters', () => {
    useInquiriesStore.getState().setSearch('Siti')
    useInquiriesStore.getState().setStatusFilter('enrolled')
    useInquiriesStore.getState().setDateFrom('2026-01-01')
    useInquiriesStore.getState().setDateTo('2026-06-30')
    useInquiriesStore.getState().setPage(4)
    const s = useInquiriesStore.getState()
    expect(s.page).toBe(4)
    expect(s.search).toBe('Siti')
    expect(s.statusFilter).toBe('enrolled')
    expect(s.dateFrom).toBe('2026-01-01')
    expect(s.dateTo).toBe('2026-06-30')
  })

  test('newest first by default; setSort resets page to 1 and clearFilters keeps the sort', () => {
    expect(useInquiriesStore.getState()).toMatchObject({ sort: 'created_at', order: 'desc' })
    useInquiriesStore.getState().setPage(3)
    useInquiriesStore.getState().setSort('parent_name', 'asc')
    expect(useInquiriesStore.getState()).toMatchObject({
      sort: 'parent_name',
      order: 'asc',
      page: 1,
    })
    useInquiriesStore.getState().clearFilters()
    expect(useInquiriesStore.getState().sort).toBe('parent_name')
    useInquiriesStore.getState().setSort('created_at', 'desc')
  })

  test('clearFilters resets everything', () => {
    useInquiriesStore.getState().setSearch('test')
    useInquiriesStore.getState().setStatusFilter('closed')
    useInquiriesStore.getState().setDateFrom('2026-01-01')
    useInquiriesStore.getState().setDateTo('2026-12-31')
    useInquiriesStore.getState().setPage(5)
    useInquiriesStore.getState().clearFilters()
    const s = useInquiriesStore.getState()
    expect(s.page).toBe(1)
    expect(s.search).toBe('')
    expect(s.statusFilter).toBe('')
    expect(s.dateFrom).toBe('')
    expect(s.dateTo).toBe('')
  })
})

// ═════════════════════════════════════════════════════════════════════════════
// incidentsStore — page, search, 3 filters
// ═════════════════════════════════════════════════════════════════════════════

describe('incidentsStore', () => {
  beforeEach(() => useIncidentsStore.getState().reset())

  test('defaults: page 1, empty search/filters', () => {
    const s = useIncidentsStore.getState()
    expect(s.page).toBe(1)
    expect(s.search).toBe('')
    expect(s.typeFilter).toBe('')
    expect(s.severityFilter).toBe('')
    expect(s.statusFilter).toBe('')
  })

  test('setSearch resets page to 1', () => {
    useIncidentsStore.getState().setPage(5)
    useIncidentsStore.getState().setSearch('fall')
    const s = useIncidentsStore.getState()
    expect(s.search).toBe('fall')
    expect(s.page).toBe(1)
  })

  test('setTypeFilter resets page to 1', () => {
    useIncidentsStore.getState().setPage(3)
    useIncidentsStore.getState().setTypeFilter('injury')
    const s = useIncidentsStore.getState()
    expect(s.typeFilter).toBe('injury')
    expect(s.page).toBe(1)
  })

  test('sorts by incident date, newest first; setSort resets page to 1', () => {
    expect(useIncidentsStore.getState()).toMatchObject({ sort: 'incident_date', order: 'desc' })
    useIncidentsStore.getState().setPage(3)
    useIncidentsStore.getState().setSort('severity', 'asc')
    expect(useIncidentsStore.getState()).toMatchObject({ sort: 'severity', order: 'asc', page: 1 })
  })

  test('setSeverityFilter resets page to 1', () => {
    useIncidentsStore.getState().setPage(2)
    useIncidentsStore.getState().setSeverityFilter('serious')
    const s = useIncidentsStore.getState()
    expect(s.severityFilter).toBe('serious')
    expect(s.page).toBe(1)
  })

  test('setStatusFilter resets page to 1', () => {
    useIncidentsStore.getState().setPage(4)
    useIncidentsStore.getState().setStatusFilter('resolved')
    const s = useIncidentsStore.getState()
    expect(s.statusFilter).toBe('resolved')
    expect(s.page).toBe(1)
  })

  test('setPage preserves all filters', () => {
    useIncidentsStore.getState().setSearch('test')
    useIncidentsStore.getState().setTypeFilter('injury')
    useIncidentsStore.getState().setSeverityFilter('moderate')
    useIncidentsStore.getState().setStatusFilter('open')
    useIncidentsStore.getState().setPage(3)
    const s = useIncidentsStore.getState()
    expect(s.page).toBe(3)
    expect(s.search).toBe('test')
    expect(s.typeFilter).toBe('injury')
    expect(s.severityFilter).toBe('moderate')
    expect(s.statusFilter).toBe('open')
  })

  test('reset returns to initial state', () => {
    useIncidentsStore.getState().setSearch('test')
    useIncidentsStore.getState().setTypeFilter('injury')
    useIncidentsStore.getState().setSeverityFilter('serious')
    useIncidentsStore.getState().setStatusFilter('resolved')
    useIncidentsStore.getState().setPage(5)
    useIncidentsStore.getState().reset()
    const s = useIncidentsStore.getState()
    expect(s.page).toBe(1)
    expect(s.search).toBe('')
    expect(s.typeFilter).toBe('')
    expect(s.severityFilter).toBe('')
    expect(s.statusFilter).toBe('')
  })
})

// ═════════════════════════════════════════════════════════════════════════════
// careersStore — page, search, statusFilter, typeFilter, sort
// ═════════════════════════════════════════════════════════════════════════════

describe('careersStore', () => {
  beforeEach(() => useCareersStore.getState().reset())

  test('defaults: page 1, no filters, website order', () => {
    expect(useCareersStore.getState()).toMatchObject({
      page: 1,
      search: '',
      statusFilter: '',
      typeFilter: '',
      sort: 'display_order',
      order: 'asc',
    })
  })

  test('setSearch resets page to 1', () => {
    useCareersStore.getState().setPage(5)
    useCareersStore.getState().setSearch('teacher')
    const s = useCareersStore.getState()
    expect(s.search).toBe('teacher')
    expect(s.page).toBe(1)
  })

  test('setStatusFilter, setTypeFilter and setSort reset page to 1', () => {
    useCareersStore.getState().setPage(3)
    useCareersStore.getState().setStatusFilter('published')
    expect(useCareersStore.getState()).toMatchObject({ statusFilter: 'published', page: 1 })
    useCareersStore.getState().setPage(3)
    useCareersStore.getState().setTypeFilter('part_time')
    expect(useCareersStore.getState()).toMatchObject({ typeFilter: 'part_time', page: 1 })
    useCareersStore.getState().setPage(2)
    useCareersStore.getState().setSort('title', 'desc')
    expect(useCareersStore.getState()).toMatchObject({ sort: 'title', order: 'desc', page: 1 })
  })

  test('setPage preserves filters', () => {
    useCareersStore.getState().setSearch('test')
    useCareersStore.getState().setStatusFilter('draft')
    useCareersStore.getState().setTypeFilter('contract')
    useCareersStore.getState().setPage(3)
    expect(useCareersStore.getState()).toMatchObject({
      page: 3,
      search: 'test',
      statusFilter: 'draft',
      typeFilter: 'contract',
    })
  })

  test('reset returns to initial state', () => {
    useCareersStore.getState().setSearch('test')
    useCareersStore.getState().setStatusFilter('published')
    useCareersStore.getState().setTypeFilter('internship')
    useCareersStore.getState().setSort('created_at', 'desc')
    useCareersStore.getState().setPage(5)
    useCareersStore.getState().reset()
    expect(useCareersStore.getState()).toMatchObject({
      page: 1,
      search: '',
      statusFilter: '',
      typeFilter: '',
      sort: 'display_order',
      order: 'asc',
    })
  })
})

// ═════════════════════════════════════════════════════════════════════════════
// jobApplicationsStore — page, search, statusFilter, postingFilter, sort
// ═════════════════════════════════════════════════════════════════════════════

describe('jobApplicationsStore', () => {
  beforeEach(() => useJobApplicationsStore.getState().reset())

  test('defaults: page 1, no filters, newest first', () => {
    expect(useJobApplicationsStore.getState()).toMatchObject({
      page: 1,
      search: '',
      statusFilter: '',
      postingFilter: '',
      sort: 'created_at',
      order: 'desc',
    })
  })

  test('setSearch, setStatusFilter, setPostingFilter and setSort reset page to 1', () => {
    const st = useJobApplicationsStore.getState
    st().setPage(4)
    st().setSearch('Ali')
    expect(st()).toMatchObject({ search: 'Ali', page: 1 })
    st().setPage(4)
    st().setStatusFilter('hired')
    expect(st()).toMatchObject({ statusFilter: 'hired', page: 1 })
    st().setPage(4)
    st().setPostingFilter('p-1')
    expect(st()).toMatchObject({ postingFilter: 'p-1', page: 1 })
    st().setPage(4)
    st().setSort('applicant_name', 'asc')
    expect(st()).toMatchObject({ sort: 'applicant_name', order: 'asc', page: 1 })
  })

  test('setPage preserves filters', () => {
    useJobApplicationsStore.getState().setStatusFilter('new')
    useJobApplicationsStore.getState().setPostingFilter('p-2')
    useJobApplicationsStore.getState().setPage(3)
    expect(useJobApplicationsStore.getState()).toMatchObject({
      page: 3,
      statusFilter: 'new',
      postingFilter: 'p-2',
    })
  })

  test('reset returns to initial state', () => {
    useJobApplicationsStore.getState().setSearch('x')
    useJobApplicationsStore.getState().setPostingFilter('p-1')
    useJobApplicationsStore.getState().setSort('status', 'asc')
    useJobApplicationsStore.getState().reset()
    expect(useJobApplicationsStore.getState()).toMatchObject({
      search: '',
      postingFilter: '',
      sort: 'created_at',
      order: 'desc',
    })
  })
})

// ═════════════════════════════════════════════════════════════════════════════
// attendanceStore — day, class, status tab, search, sort, page, pendingChanges
// ═════════════════════════════════════════════════════════════════════════════

describe('attendanceStore', () => {
  beforeEach(() => useAttendanceStore.getState().reset())

  test('defaults: today as a local date, page 1, no filters, by name, nothing pending', () => {
    const s = useAttendanceStore.getState()
    const now = new Date()
    const local = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, '0'),
      String(now.getDate()).padStart(2, '0'),
    ].join('-')
    expect(s.selectedDate).toBe(local)
    expect(s.page).toBe(1)
    expect(s.classFilter).toBe('')
    expect(s.statusFilter).toBe('')
    expect(s.search).toBe('')
    expect(s.sort).toBe('full_name')
    expect(s.order).toBe('asc')
    expect(s.pendingChanges.size).toBe(0)
  })

  test('a new day or class resets the page and drops unsaved marks', () => {
    const st = useAttendanceStore.getState()
    st.setPage(3)
    st.setPending('s1', { status: 'present' })
    st.setSelectedDate('2025-06-15')
    let s = useAttendanceStore.getState()
    expect(s.selectedDate).toBe('2025-06-15')
    expect(s.page).toBe(1)
    expect(s.pendingChanges.size).toBe(0)

    s.setPage(2)
    s.setPending('s1', { status: 'late' })
    s.setClassFilter('class-uuid-1')
    s = useAttendanceStore.getState()
    expect(s.classFilter).toBe('class-uuid-1')
    expect(s.page).toBe(1)
    expect(s.pendingChanges.size).toBe(0)
  })

  test('tabs, search, sort and paging keep unsaved marks', () => {
    const st = useAttendanceStore.getState()
    st.setPending('s1', { status: 'absent' })
    st.setPage(2)
    st.setStatusFilter('unmarked')
    expect(useAttendanceStore.getState().page).toBe(1)
    st.setSearch('ali')
    st.setSort('full_name', 'desc')
    st.setPage(2)
    const s = useAttendanceStore.getState()
    expect(s.statusFilter).toBe('unmarked')
    expect(s.search).toBe('ali')
    expect(s.order).toBe('desc')
    expect(s.pendingChanges.get('s1')).toEqual({ status: 'absent' })
  })

  test('a new status keeps a note already typed', () => {
    const st = useAttendanceStore.getState()
    st.setPending('s1', { status: 'absent', notes: 'Fever' })
    st.setPending('s1', { status: 'excused' })
    expect(useAttendanceStore.getState().pendingChanges.get('s1')).toEqual({
      status: 'excused',
      notes: 'Fever',
    })
  })

  test('setPendingForMany marks several children and keeps their notes', () => {
    const st = useAttendanceStore.getState()
    st.setPending('s1', { status: 'absent', notes: 'Fever' })
    st.setPendingForMany(['s1', 's2'], { status: 'present' })
    const p = useAttendanceStore.getState().pendingChanges
    expect(p.get('s1')).toEqual({ status: 'present', notes: 'Fever' })
    expect(p.get('s2')).toEqual({ status: 'present' })
  })

  test('dropPending and clearPending remove unsaved marks', () => {
    const st = useAttendanceStore.getState()
    st.setPendingForMany(['s1', 's2', 's3'], { status: 'late' })
    st.dropPending(['s2'])
    expect([...useAttendanceStore.getState().pendingChanges.keys()]).toEqual(['s1', 's3'])
    st.clearPending()
    expect(useAttendanceStore.getState().pendingChanges.size).toBe(0)
  })
})

// ═════════════════════════════════════════════════════════════════════════════
// dailyReportsStore — day, class, tabs, search, sort, page, pendingChanges
// ═════════════════════════════════════════════════════════════════════════════

describe('dailyReportsStore', () => {
  beforeEach(() => useDailyReportsStore.getState().reset())

  test('defaults: today as a local date, page 1, no filters, by name, nothing pending', () => {
    const s = useDailyReportsStore.getState()
    const now = new Date()
    const local = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, '0'),
      String(now.getDate()).padStart(2, '0'),
    ].join('-')
    expect(s.selectedDate).toBe(local)
    expect(s).toMatchObject({
      page: 1,
      classFilter: '',
      filledFilter: '',
      search: '',
      sort: 'full_name',
      order: 'asc',
    })
    expect(s.pendingChanges.size).toBe(0)
  })

  test('a new day or class resets the page and drops unsaved edits', () => {
    const st = useDailyReportsStore.getState
    st().setPage(3)
    st().setPendingChange('s1', { mood: 'happy' })
    st().setSelectedDate('2026-04-01')
    expect(st()).toMatchObject({ selectedDate: '2026-04-01', page: 1 })
    expect(st().pendingChanges.size).toBe(0)
    st().setPage(2)
    st().setPendingChange('s1', { mood: 'happy' })
    st().setClassFilter('class-uuid-1')
    expect(st()).toMatchObject({ classFilter: 'class-uuid-1', page: 1 })
    expect(st().pendingChanges.size).toBe(0)
  })

  test('search, tabs, sort and paging keep unsaved edits', () => {
    const st = useDailyReportsStore.getState
    st().setPendingChange('s1', { mood: 'happy' })
    st().setPage(3)
    st().setSearch('ali')
    expect(st()).toMatchObject({ search: 'ali', page: 1 })
    st().setFilledFilter('empty')
    st().setSort('full_name', 'desc')
    st().setPage(2)
    expect(st()).toMatchObject({ filledFilter: 'empty', order: 'desc', page: 2 })
    expect(st().pendingChanges.get('s1')).toEqual({ mood: 'happy' })
  })

  test('setPendingChange merges fields for the same child', () => {
    useDailyReportsStore.getState().setPendingChange('s1', { mood: 'happy' })
    useDailyReportsStore.getState().setPendingChange('s1', { nap_minutes: 60 })
    expect(useDailyReportsStore.getState().pendingChanges.get('s1')).toEqual({
      mood: 'happy',
      nap_minutes: 60,
    })
  })

  test('setPendingForMany applies one change to several children, keeping their other edits', () => {
    useDailyReportsStore.getState().setPendingChange('s1', { nap_minutes: 30 })
    useDailyReportsStore.getState().setPendingForMany(['s1', 's2'], { mood: 'tired' })
    const changes = useDailyReportsStore.getState().pendingChanges
    expect(changes.get('s1')).toEqual({ nap_minutes: 30, mood: 'tired' })
    expect(changes.get('s2')).toEqual({ mood: 'tired' })
  })

  test('dropPending forgets the edits of those children only', () => {
    useDailyReportsStore.getState().setPendingForMany(['s1', 's2', 's3'], { mood: 'okay' })
    useDailyReportsStore.getState().dropPending(['s1', 's3'])
    expect([...useDailyReportsStore.getState().pendingChanges.keys()]).toEqual(['s2'])
  })

  test('clearPendingChanges removes every edit', () => {
    useDailyReportsStore.getState().setPendingChange('s1', { mood: 'happy' })
    useDailyReportsStore.getState().setPendingChange('s2', { nap_minutes: 30 })
    useDailyReportsStore.getState().clearPendingChanges()
    expect(useDailyReportsStore.getState().pendingChanges.size).toBe(0)
  })
})

// ═════════════════════════════════════════════════════════════════════════════
// artWallStore — page, search, visibility, sort
// ═════════════════════════════════════════════════════════════════════════════

describe('artWallStore', () => {
  beforeEach(() => useArtWallStore.getState().reset())

  test('defaults: page 1, everything shown, website order', () => {
    expect(useArtWallStore.getState()).toMatchObject({
      page: 1,
      search: '',
      visibilityFilter: '',
      sort: 'display_order',
      order: 'asc',
    })
  })

  test('setSearch, setVisibilityFilter and setSort reset page to 1', () => {
    useArtWallStore.getState().setPage(4)
    useArtWallStore.getState().setSearch('butterfly')
    expect(useArtWallStore.getState()).toMatchObject({ search: 'butterfly', page: 1 })
    useArtWallStore.getState().setPage(2)
    useArtWallStore.getState().setVisibilityFilter('hidden')
    expect(useArtWallStore.getState()).toMatchObject({ visibilityFilter: 'hidden', page: 1 })
    useArtWallStore.getState().setPage(3)
    useArtWallStore.getState().setSort('student_name', 'asc')
    expect(useArtWallStore.getState()).toMatchObject({ sort: 'student_name', page: 1 })
  })

  test('setPage preserves search', () => {
    useArtWallStore.getState().setSearch('butterfly')
    useArtWallStore.getState().setPage(3)
    expect(useArtWallStore.getState()).toMatchObject({ page: 3, search: 'butterfly' })
  })

  test('reset returns to initial state', () => {
    useArtWallStore.getState().setSearch('fish')
    useArtWallStore.getState().setVisibilityFilter('shown')
    useArtWallStore.getState().setSort('artwork_date', 'desc')
    useArtWallStore.getState().reset()
    expect(useArtWallStore.getState()).toMatchObject({
      page: 1,
      search: '',
      visibilityFilter: '',
      sort: 'display_order',
      order: 'asc',
    })
  })
})

// ═════════════════════════════════════════════════════════════════════════════
// settingsStore — darkMode, lang (persist + DOM side effects)
// ═════════════════════════════════════════════════════════════════════════════

describe('settingsStore', () => {
  // Mock DOM APIs that toggleDark() uses
  const mockAdd = vi.fn()
  const mockRemove = vi.fn()
  const mockSetAttribute = vi.fn()

  beforeEach(async () => {
    mockAdd.mockClear()
    mockRemove.mockClear()
    mockSetAttribute.mockClear()

    vi.stubGlobal('document', {
      documentElement: { classList: { add: mockAdd, remove: mockRemove } },
      querySelector: () => ({ setAttribute: mockSetAttribute }),
    })

    // Dynamic import to avoid issues with top-level document access
    const { useSettingsStore } = await import('./settingsStore')
    useSettingsStore.setState({ darkMode: false, lang: 'en' })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  test('toggleDark flips darkMode state', async () => {
    const { useSettingsStore } = await import('./settingsStore')
    expect(useSettingsStore.getState().darkMode).toBe(false)
    useSettingsStore.getState().toggleDark()
    expect(useSettingsStore.getState().darkMode).toBe(true)
    useSettingsStore.getState().toggleDark()
    expect(useSettingsStore.getState().darkMode).toBe(false)
  })

  test('toggleDark applies dark class to document', async () => {
    const { useSettingsStore } = await import('./settingsStore')
    useSettingsStore.getState().toggleDark()
    expect(mockAdd).toHaveBeenCalledWith('dark')

    useSettingsStore.getState().toggleDark()
    expect(mockRemove).toHaveBeenCalledWith('dark')
  })

  test('setLang updates language', async () => {
    const { useSettingsStore } = await import('./settingsStore')
    useSettingsStore.getState().setLang('ms')
    expect(useSettingsStore.getState().lang).toBe('ms')
    useSettingsStore.getState().setLang('en')
    expect(useSettingsStore.getState().lang).toBe('en')
  })
})

// ═════════════════════════════════════════════════════════════════════════════
// permissionsStore — Staff list: page, search, role and status filters
// ═════════════════════════════════════════════════════════════════════════════

describe('permissionsStore', () => {
  beforeEach(() => usePermissionsStore.getState().reset())

  test('defaults: page 1, no search or filters', () => {
    const s = usePermissionsStore.getState()
    expect(s.page).toBe(1)
    expect(s.search).toBe('')
    expect(s.roleFilter).toBe('')
    expect(s.statusFilter).toBe('')
  })

  test('search and both filters reset page to 1', () => {
    const s = usePermissionsStore.getState()
    s.setPage(3)
    s.setSearch('aina')
    expect(usePermissionsStore.getState().page).toBe(1)
    s.setPage(3)
    s.setRoleFilter('role-1')
    expect(usePermissionsStore.getState().page).toBe(1)
    s.setPage(3)
    s.setStatusFilter('invited')
    expect(usePermissionsStore.getState()).toMatchObject({
      page: 1,
      search: 'aina',
      roleFilter: 'role-1',
      statusFilter: 'invited',
    })
  })
})
