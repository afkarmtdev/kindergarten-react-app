import { useState } from 'react'
import { Megaphone } from 'lucide-react'
import { CHIP_TONES } from '@/components/ui/data-table/chipTones'
import type { Announcement } from '@/types'
import { ANNOUNCEMENT_CATEGORY } from '../announcementMeta'

const SIZES = {
  compact: { box: 'w-12 h-[27px] rounded-lg', icon: 13 },
  table: { box: 'w-16 h-9 rounded-lg', icon: 16 },
  list: { box: 'w-[72px] h-[41px] rounded-xl', icon: 16 },
}

/**
 * The banner as a 16:9 thumbnail, as it was cropped. With no banner, or one that no longer
 * loads, a tile in the category's wash with a megaphone.
 */
export function AnnouncementThumb({
  announcement: a,
  size = 'table',
}: {
  announcement: Announcement
  size?: keyof typeof SIZES
}) {
  const [broken, setBroken] = useState(false)
  const { box, icon } = SIZES[size]

  return a.image_url && !broken ? (
    <img
      src={a.image_url}
      alt=""
      loading="lazy"
      onError={() => setBroken(true)}
      className={`${box} shrink-0 object-cover bg-gray-100 dark:bg-gray-800`}
    />
  ) : (
    <span
      className={`${box} shrink-0 flex items-center justify-center ${CHIP_TONES[ANNOUNCEMENT_CATEGORY[a.category].tone]}`}
    >
      <Megaphone size={icon} />
    </span>
  )
}
