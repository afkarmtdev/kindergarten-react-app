import { useT } from '@/hooks/useT'
import { CHIP_TONES } from '@/components/ui/data-table/chipTones'
import { ANNOUNCEMENT_CATEGORY, type AnnouncementCategory } from '../announcementMeta'

/** The category as a wash pill (no dot: it is a kind, not a state) */
export function AnnouncementCategoryPill({ category }: { category: AnnouncementCategory }) {
  const t = useT()
  const meta = ANNOUNCEMENT_CATEGORY[category]
  return (
    <span
      className={`inline-flex h-6 items-center px-2.5 rounded-full text-[11px] font-extrabold whitespace-nowrap ${CHIP_TONES[meta.tone]}`}
    >
      {t(meta.label)}
    </span>
  )
}
