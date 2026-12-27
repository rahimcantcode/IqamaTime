'use client'

import { useState, useMemo } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { ChevronLeft, Clock, Sparkles } from 'lucide-react'
import { DHIKR_DETAIL_CONTENT } from '@/lib/dhikr-data'
import { POST_SALAH_DHIKR_DETAIL } from '@/lib/post-salah-dhikr'
import { MORNING_ADHKAR_DETAIL, EVENING_ADHKAR_DETAIL } from '@/lib/morning-evening-adhkar'
import DhikrLiquidCard from '@/components/dhikr-liquid-card'
import DhikrTasbihGroupCard from '@/components/dhikr-tasbih-group-card'

type Mode = 'simple' | 'interactive'

export default function DhikrDetailPage() {
  const params  = useParams()
  const router  = useRouter()
  const slug    = typeof params.slug === 'string' ? params.slug : ''
  const detail  = slug === 'post-salah'
    ? POST_SALAH_DHIKR_DETAIL
    : slug === 'morning'
      ? MORNING_ADHKAR_DETAIL
      : slug === 'evening'
        ? EVENING_ADHKAR_DETAIL
        : DHIKR_DETAIL_CONTENT[slug]

  const [mode, setMode] = useState<Mode>('interactive')

  const fallbackTitle = useMemo(() =>
    slug.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' '),
    [slug]
  )

  const splitIndex = detail?.tasbihGroupIndex ?? detail?.items.length ?? 0

  const scrollToTasbih = () => {
    document.querySelector('[data-dhikr-card="tasbih-group"]')?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    })
  }

  return (
    <main
      className="dhikr-shell min-h-screen bg-[--background] scrollbar-none"
      style={{ paddingTop: 'max(env(safe-area-inset-top), 16px)' }}
    >
      <div className="flex items-center gap-2 px-4 pb-1 pt-2">
        <button
          type="button"
          onClick={() => router.push('/dhikr')}
          className="pressable flex min-h-11 items-center gap-1 rounded-full px-2 py-1.5"
          style={{ color: 'var(--text-secondary)' }}
          aria-label="Go back"
        >
          <ChevronLeft className="h-4 w-4" />
          <span className="text-sm">Dhikr</span>
        </button>
      </div>

      <div className="px-6 pb-32 pt-3">
        <div className="mb-5">
          <h1 className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
            {detail?.title ?? fallbackTitle}
          </h1>
          {['entering-masjid','leaving-masjid','going-to-masjid'].includes(slug) && <div className="dua-arch" aria-hidden/>}
          <div className="ornament" aria-hidden/>
          {detail?.description && (
            <p className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
              {detail.description}
            </p>
          )}
        </div>

        {detail ? (
          <>
            <div
              className="mb-5 inline-flex rounded-full p-0.5"
              style={{ background: 'rgba(31,41,55,0.06)', border: '1px solid rgba(31,41,55,0.08)' }}
            >
              {(['simple', 'interactive'] as Mode[]).map(m => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  aria-pressed={mode === m}
                  className="min-h-11 rounded-full px-5 py-1.5 text-sm font-semibold capitalize transition-all duration-200"
                  style={
                    mode === m
                      ? { background: '#FFFFFF', color: 'var(--text-primary)', boxShadow: '0 1px 4px rgba(31,41,55,0.10)' }
                      : { background: 'transparent', color: 'var(--text-muted)' }
                  }
                >
                  {m === 'simple' ? 'Read' : 'Counter'}
                </button>
              ))}
            </div>

            {detail.sequence && (
              <details className="mb-5">
                <summary
                  className="mb-3 cursor-pointer text-xs font-semibold uppercase tracking-[0.18em]"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Suggested Sequence
                </summary>

                <div
                  className="overflow-hidden rounded-[1.35rem]"
                  style={{ background: '#FFFFFF', border: '1px solid #E7E2D8', boxShadow: '0 1px 4px rgba(31,41,55,0.05)' }}
                >
                  {detail.sequence.map((step, index) => (
                    <div
                      key={step.id}
                      className={`flex gap-3 p-4 ${index < detail.sequence!.length - 1 ? 'border-b border-[#E7E2D8]' : ''}`}
                    >
                      <div
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[0.65rem] font-bold tabular-nums"
                        style={{ background: 'rgba(200,169,81,0.12)', color: '#C8A951' }}
                      >
                        {index + 1}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-semibold leading-snug" style={{ color: 'var(--text-primary)' }}>
                            {step.title}
                          </p>
                          {step.tag && (
                            <span
                              className="shrink-0 rounded-full px-2 py-0.5 text-[0.55rem] font-semibold"
                              style={{ background: 'rgba(79,111,82,0.09)', color: '#4F6F52' }}
                            >
                              {step.tag}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                          {step.description}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </details>
            )}

            {detail.tasbihGroup && (
              <button
                type="button"
                onClick={scrollToTasbih}
                className="pressable mb-5 flex w-full items-center justify-center gap-2 rounded-full px-4 py-3 text-sm font-semibold"
                style={{
                  background: 'linear-gradient(135deg, rgba(200,169,81,0.20), rgba(79,111,82,0.14))',
                  border: '1px solid rgba(200,169,81,0.28)',
                  color: 'var(--text-primary)',
                }}
              >
                <Sparkles className="h-4 w-4" style={{ color: '#C8A951' }} />
                Start Tasbih
              </button>
            )}

            <div id={detail.tasbihGroup ? 'tasbih-counters' : undefined} className="flex scroll-mt-4 flex-col gap-4">
              {detail.items.slice(0, splitIndex).map((item, index) => (
                <DhikrLiquidCard key={item.id} item={item} mode={mode} position={index + 1} />
              ))}

              {detail.tasbihGroup && (
                <DhikrTasbihGroupCard
                  key="tasbih-group"
                  items={detail.tasbihGroup}
                  mode={mode}
                />
              )}

              {detail.items.slice(splitIndex).map((item, index) => (
                <DhikrLiquidCard key={item.id} item={item} mode={mode} position={splitIndex + index + 1} />
              ))}
            </div>

            {mode === 'interactive' && (
              <p
                className="mt-6 text-center text-xs"
                style={{ color: 'var(--text-muted)' }}
              >
                Tap a card to count · use reset when needed
              </p>
            )}
          </>
        ) : (
          <div
            className="flex flex-col items-center rounded-[1.35rem] px-6 py-10 text-center"
            style={{ background: '#FFFFFF', border: '1px solid #E7E2D8', boxShadow: '0 1px 4px rgba(31,41,55,0.05)' }}
          >
            <div
              className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl"
              style={{ background: 'rgba(200,169,81,0.10)', border: '1px solid rgba(200,169,81,0.20)' }}
            >
              <Clock className="h-5 w-5" style={{ color: '#C8A951' }} />
            </div>
            <p className="mb-1 text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              Content coming soon
            </p>
            <p className="max-w-[220px] text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              This section is being prepared with care. Check back soon.
            </p>
          </div>
        )}
      </div>
    </main>
  )
}
