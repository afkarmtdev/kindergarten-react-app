import { useEffect, useId, useState } from 'react'
import type { OperatingHours } from '@/types'
import { Mascot } from '@/components/ui/Mascot'
import { useSettingsStore } from '@/store/settingsStore'
import { useT } from '@/hooks/useT'
import { formatTime } from '@/lib/formatOperatingHours'
import { getOpenStatus, hasAnyHours, shortWeekday, SCHOOL_TIME_ZONE } from '@/lib/openStatus'

interface PostcardStampProps {
  hours: OperatingHours | null
  schoolName: string
}

/** Wavy cancellation lines trailing off the postmark, drawn on an 84 x 52 grid. */
const CANCEL_LINES = [8, 20, 32, 44].map((y) => `M0 ${y} q7 -6 14 0 t14 0 t14 0 t14 0 t14 0 t14 0`)

/** Ring text arcs: the top line sits on r46, the bottom line hangs under r52. */
const TOP_ARC_LENGTH = 144
const BOTTOM_ARC_LENGTH = 163

/** Shrinks ring text that would run past its arc (long school names, BM strings). */
function ringFontSize(text: string, arcLength: number): number {
  return Math.min(10.5, arcLength / Math.max(1, text.length * 0.74))
}

/**
 * The Find Us postcard's stamp corner: Little seed on a perforated stamp, and a
 * rubber postmark over it with today's date and whether the school is open right
 * now, in school time. The clock is re-read every minute so a page left open
 * flips from open to closed on time. Without any hours the postmark carries the
 * school name and the date only.
 */
export function PostcardStamp({ hours, schoolName }: PostcardStampProps) {
  const t = useT()
  const lang = useSettingsStore((s) => s.lang)
  const darkMode = useSettingsStore((s) => s.darkMode)
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000)
    return () => window.clearInterval(id)
  }, [])

  const locale = lang === 'ms' ? 'ms-MY' : 'en-MY'
  const stampDate = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { timeZone: SCHOOL_TIME_ZONE, ...options })
      .format(now)
      .toUpperCase()

  let top = schoolName
  let bottom = ''
  let ink = 'text-ink-sky'
  if (hasAnyHours(hours)) {
    const status = getOpenStatus(hours, now)
    top = t(status.open ? 'postmarkOpen' : 'postmarkClosed')
    ink = status.open ? 'text-ink-mint' : 'text-ink-peach'
    if (status.open && status.closesAt) {
      bottom = t('postmarkTill', { time: formatTime(status.closesAt) })
    } else if (status.next) {
      const time = formatTime(status.next.time)
      const when = status.next.today ? time : `${shortWeekday(status.next.day, locale)} ${time}`
      bottom = t('postmarkOpens', { when })
    }
  }
  top = top.toUpperCase()
  bottom = bottom.toUpperCase()
  const topSize = ringFontSize(top, TOP_ARC_LENGTH)
  const bottomSize = ringFontSize(bottom, BOTTOM_ARC_LENGTH)

  return (
    <div className="relative w-[210px] h-32 shrink-0 origin-top-right scale-[0.82] -mb-6 md:scale-100 md:mb-0">
      {hasAnyHours(hours) && (
        <span className="sr-only">{[top, bottom].filter(Boolean).join(', ')}</span>
      )}

      {/* Perforated stamp: dotted border in the card colour reads as the punched edge */}
      <div
        className="absolute right-0 top-0 w-[104px] h-[124px] rotate-3 bg-wash-butter border-[6px] border-dotted border-white dark:border-gray-900"
        aria-hidden="true"
      >
        <div className="absolute inset-1 border-[1.5px] border-ink-butter flex flex-col items-center justify-center gap-0.5">
          <Mascot size={64} cap={darkMode ? 'nightcap' : 'none'} />
          <span className="font-fun font-bold text-[8px] leading-tight tracking-wider uppercase text-ink-butter text-center w-full px-1 break-words line-clamp-2">
            {schoolName}
          </span>
        </div>
      </div>

      {/* Postmark */}
      <svg
        viewBox="0 0 120 120"
        className={`absolute left-0 top-2.5 w-[118px] h-[118px] -rotate-[10deg] ${ink}`}
        aria-hidden="true"
      >
        <defs>
          <path id={`${uid}-top`} d="M14 60 A46 46 0 0 1 106 60" />
          <path id={`${uid}-bottom`} d="M8 60 A52 52 0 0 0 112 60" />
          <filter id={`${uid}-ink`} x="-10%" y="-10%" width="120%" height="120%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.9"
              numOctaves="2"
              seed="4"
              result="n"
            />
            <feDisplacementMap in="SourceGraphic" in2="n" scale="2.5" />
          </filter>
        </defs>
        <g fill="none" stroke="currentColor" strokeWidth="2.2" filter={`url(#${uid}-ink)`}>
          <circle cx="60" cy="60" r="56" />
          <circle cx="60" cy="60" r="36" />
        </g>
        <g fill="currentColor" fontFamily="Fredoka, sans-serif" fontWeight="600">
          <text textAnchor="middle" fontSize={topSize} letterSpacing={topSize * 0.11}>
            <textPath href={`#${uid}-top`} startOffset="50%">
              {top}
            </textPath>
          </text>
          {bottom && (
            <text textAnchor="middle" fontSize={bottomSize} letterSpacing={bottomSize * 0.11}>
              <textPath href={`#${uid}-bottom`} startOffset="50%">
                {bottom}
              </textPath>
            </text>
          )}
          <text x="60" y="54" textAnchor="middle" fontSize="10">
            {stampDate({ weekday: 'short' })}
          </text>
          <text x="60" y="72" textAnchor="middle" fontSize="17" fontWeight="700">
            {stampDate({ day: 'numeric', month: 'short' })}
          </text>
        </g>
      </svg>

      {/* Cancellation waves trailing off to the left, clear of the stamp art */}
      <svg
        viewBox="0 0 84 52"
        className={`absolute -left-[80px] top-11 w-[84px] h-[52px] -rotate-[10deg] ${ink}`}
        aria-hidden="true"
      >
        <g
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          filter={`url(#${uid}-ink)`}
        >
          {CANCEL_LINES.map((d) => (
            <path key={d} d={d} />
          ))}
        </g>
      </svg>
    </div>
  )
}
