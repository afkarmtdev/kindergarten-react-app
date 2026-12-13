import { useT } from '@/hooks/useT'
import { useSettingsStore } from '@/store/settingsStore'
import { CORK_STYLE, CORK_STYLE_DARK } from '@/pages/art-wall/constants'
import { ArtworkCard } from '@/pages/art-wall/components/ArtworkCard'
import type { ArtWallItem } from '@/types'

/**
 * A patch of cork with the artwork pinned on it as the website shows it: the same card,
 * frame, pin and tilt. Read only.
 */
export function ArtworkWallPreview({ item }: { item: ArtWallItem }) {
  const t = useT()
  const darkMode = useSettingsStore((s) => s.darkMode)

  return (
    <div
      className="rounded-2xl border border-amber-300/60 dark:border-amber-800/30 bg-amber-100/80 dark:bg-amber-950/40 px-6 pt-9 pb-6 flex justify-center"
      style={darkMode ? CORK_STYLE_DARK : CORK_STYLE}
    >
      {item.photo_url ? (
        <div className="w-40 sm:w-44">
          <ArtworkCard item={item} design="polaroid" size="md" />
        </div>
      ) : (
        <p className="py-10 text-sm font-bold text-amber-900/70 dark:text-amber-200/70 text-center">
          {t('artPreviewEmpty')}
        </p>
      )}
    </div>
  )
}
