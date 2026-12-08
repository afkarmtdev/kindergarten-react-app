import { Fragment } from 'react'
import { Phone, Mail, Navigation } from 'lucide-react'
import { useSchoolInfo } from '@/hooks/useSchoolInfo'
import { useT } from '@/hooks/useT'
import { useFadeIn } from '@/hooks/useFadeIn'
import { formatOperatingHours } from '@/lib/formatOperatingHours'
import { hasLocationContent, safeMapEmbedUrl } from '@/lib/locationContent'
import { Wave } from './Wave'
import { StickerBadge } from './StickerBadge'
import { PostcardStamp } from './PostcardStamp'
import { FloatingDoodle } from '@/components/landing/doodles/FloatingDoodle'
import { SectionBackdrop } from './SectionBackdrop'
import { SpotlightGlow, TITLE_GLOW_HEIGHT } from './SpotlightGlow'
import { CrayonWord } from './CrayonWord'
import { DoodleTurtle } from '@/components/landing/doodles/DoodleTurtle'
import { DoodleStar } from '@/components/landing/doodles/DoodleStar'
import { DoodleCloud } from '@/components/landing/doodles/DoodleCloud'
import { DoodleSparkle } from '@/components/landing/doodles/DoodleSparkle'

const LABEL =
  'mt-3 mb-1 font-extrabold text-[11px] uppercase tracking-[0.14em] text-gray-500 dark:text-gray-400'

/**
 * Find Us (#location): one airmail postcard. The live Google map is the picture;
 * the address side has the stamp and a live postmark (PostcardStamp), the address
 * handwritten on ruled lines, the hours and contacts, and two buttons. Without a
 * map the card is the address side only, at half the width.
 */
export function LocationSection() {
  const t = useT()
  const { address, phone, email, operatingHours, googleMapsEmbedUrl, schoolName } = useSchoolInfo({
    public: true,
  })
  const { ref, isVisible } = useFadeIn()

  if (!hasLocationContent({ address, phone, email, operatingHours, googleMapsEmbedUrl })) {
    return null
  }

  const mapEmbedUrl = safeMapEmbedUrl(googleMapsEmbedUrl)
  const query = encodeURIComponent(address)
  const mapsSearchUrl = `https://www.google.com/maps/search/${query}`
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${query}`
  const hoursRows = operatingHours ? formatOperatingHours(operatingHours) : []
  const hasContact = !!(phone || email)

  return (
    <section
      id="location"
      className="relative lp-clip bg-wash-sky pt-20 transition-colors duration-200"
    >
      <SectionBackdrop tint="sky" pattern="polka">
        <SpotlightGlow
          position="top-0 left-1/2 -translate-x-1/2"
          color="#6BCB77"
          size={620}
          height={TITLE_GLOW_HEIGHT}
        />
        <FloatingDoodle ghost position="top-1/2 left-[-160px] -translate-y-1/2" mdUp>
          <DoodleCloud size={720} color="#4D96FF" />
        </FloatingDoodle>
      </SectionBackdrop>
      {/* Floating shapes — turtle tucked at the top-right corner, shrinks on phones */}
      <FloatingDoodle position="top-8 right-8" animation="slow" shrinkFrom="top-right">
        <DoodleTurtle size={380} color="#6BCB77" />
      </FloatingDoodle>
      <FloatingDoodle position="top-12 left-8" animation="spin" mdUp>
        <DoodleStar size={112} color="#FFD93D" />
      </FloatingDoodle>
      <FloatingDoodle position="bottom-24 right-8" animation="alt" delay={1.4} mdUp>
        <DoodleCloud size={204} color="#4D96FF" />
      </FloatingDoodle>
      <FloatingDoodle position="bottom-32 left-10" animation="float" delay={0.7}>
        <DoodleSparkle size={92} color="#FF6B35" />
      </FloatingDoodle>

      <div
        ref={ref}
        className={`relative max-w-6xl mx-auto px-4 sm:px-6 ${isVisible ? 'lp-fade-up' : 'opacity-0'}`}
      >
        <div className="text-center mb-12">
          <div className="mb-5">
            <StickerBadge color="bg-kinder-blue" textColor="text-white" rotate={4}>
              {t('locationBadge')}
            </StickerBadge>
          </div>
          <h2 className="font-fun text-3xl sm:text-4xl md:text-5xl font-bold text-gray-900 dark:text-white mb-4 leading-tight">
            <CrayonWord text={t('locationTitle')} color="#FFD93D" />
          </h2>
          <p className="text-gray-700 dark:text-gray-300 text-base sm:text-lg">
            {t('locationSubtitle')}
          </p>
        </div>

        {/* The postcard: tilted a touch from md, taped to the band at the top */}
        <div className={`relative md:-rotate-[0.8deg] ${mapEmbedUrl ? '' : 'max-w-xl mx-auto'}`}>
          <span
            className="absolute z-10 -top-4 left-1/2 w-32 h-8 -translate-x-1/2 rotate-3 bg-kinder-yellow/55 dark:bg-kinder-purple/45"
            aria-hidden="true"
          />
          <div className="lp-airmail rounded-[1.75rem] p-2 md:p-2.5 shadow-[0_24px_50px_-30px_rgba(52,42,34,0.45)]">
            <div
              className={`grid gap-5 md:gap-8 rounded-[1.25rem] bg-white dark:bg-gray-900 p-4 sm:p-6 ${
                mapEmbedUrl ? 'md:grid-cols-[1.08fr_2px_1fr]' : ''
              }`}
            >
              {mapEmbedUrl && (
                <>
                  <div className="relative order-2 md:order-none aspect-[4/3] md:aspect-auto md:min-h-[440px] rounded-2xl overflow-hidden border-2 border-gray-200 dark:border-gray-800 bg-gray-100 dark:bg-gray-800">
                    <iframe
                      src={mapEmbedUrl}
                      title={t('locationTitle')}
                      className="lp-map-dark absolute inset-0 w-full h-full"
                      style={{ border: 0 }}
                      loading="lazy"
                      allowFullScreen
                      referrerPolicy="no-referrer-when-downgrade"
                    />
                  </div>
                  <div
                    className="hidden md:block rounded-full bg-gray-200 dark:bg-gray-800"
                    aria-hidden="true"
                  />
                </>
              )}

              {/* Address side */}
              <div className="flex flex-col min-w-0 md:py-1">
                <div className="flex items-start justify-between gap-3">
                  <p className="pt-2 font-fun font-semibold text-[10px] md:text-xs uppercase tracking-[0.28em] text-gray-500 dark:text-gray-400">
                    {t('postcardLabel')}
                  </p>
                  <PostcardStamp hours={operatingHours} schoolName={schoolName} />
                </div>

                {address && (
                  <>
                    <p className={LABEL}>{t('postcardFindUsAt')}</p>
                    <a
                      href={mapsSearchUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="lp-ruled block font-fun font-medium text-[1.2rem] md:text-[1.375rem] text-ink-sky hover:text-gray-900 dark:hover:text-white transition-colors"
                    >
                      {address}
                    </a>
                  </>
                )}

                {(hoursRows.length > 0 || hasContact) && (
                  <div
                    className={`grid gap-x-5 gap-y-1 sm:grid-cols-2 ${
                      address
                        ? 'mt-5 pt-2 border-t-2 border-dashed border-gray-200 dark:border-gray-800'
                        : ''
                    }`}
                  >
                    {hoursRows.length > 0 && (
                      <div>
                        <p className={LABEL}>{t('postcardWhenToVisit')}</p>
                        <dl className="grid grid-cols-[auto_1fr] gap-x-3.5 gap-y-1 text-sm">
                          {hoursRows.map(({ label, time, isClosed }) => (
                            <Fragment key={label}>
                              <dt className="font-extrabold text-gray-900 dark:text-white whitespace-nowrap">
                                {label}
                              </dt>
                              <dd
                                className={
                                  isClosed
                                    ? 'text-gray-400 dark:text-gray-500'
                                    : 'text-gray-700 dark:text-gray-300'
                                }
                              >
                                {time}
                              </dd>
                            </Fragment>
                          ))}
                        </dl>
                      </div>
                    )}
                    {hasContact && (
                      <div>
                        <p className={LABEL}>{t('postcardSayHello')}</p>
                        <div className="grid gap-2 text-sm">
                          {phone && (
                            <a
                              href={`tel:${phone}`}
                              className="flex items-center gap-2.5 text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white transition-colors"
                            >
                              <Phone size={16} className="text-ink-sky flex-shrink-0" />
                              {phone}
                            </a>
                          )}
                          {email && (
                            <a
                              href={`mailto:${email}`}
                              className="flex items-center gap-2.5 min-w-0 text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white transition-colors"
                            >
                              <Mail size={16} className="text-ink-sky flex-shrink-0" />
                              <span className="truncate">{email}</span>
                            </a>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {(address || phone) && (
                  <div className="flex flex-wrap gap-2.5 mt-auto pt-6">
                    {address && (
                      <a
                        href={directionsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-auto sm:flex-none whitespace-nowrap inline-flex items-center justify-center gap-2 bg-kinder-orange text-white px-5 py-2.5 rounded-full font-extrabold text-sm shadow-lg shadow-kinder-orange/30 hover:bg-orange-500 transition-colors"
                      >
                        <Navigation size={16} strokeWidth={2.5} />
                        {t('postcardDirections')}
                      </a>
                    )}
                    {phone && (
                      <a
                        href={`tel:${phone}`}
                        className="flex-auto sm:flex-none whitespace-nowrap inline-flex items-center justify-center gap-2 bg-white dark:bg-gray-900 text-gray-900 dark:text-white border-2 border-gray-200 dark:border-gray-800 px-5 py-2.5 rounded-full font-extrabold text-sm hover:border-gray-300 dark:hover:border-gray-700 transition-colors"
                      >
                        <Phone size={16} strokeWidth={2.5} />
                        {t('postcardCall')}
                      </a>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-16">
        <Wave variant="scallop" fillClassName="fill-gray-900 dark:fill-gray-950" />
      </div>
    </section>
  )
}
