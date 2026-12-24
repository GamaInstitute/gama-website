import { useCallback, useState } from 'react'
import { Helmet }         from 'react-helmet-async'
import { useTranslation } from 'react-i18next'

import i18n               from '@/i18n'
import frOpportunities    from '@/i18n/locales/fr/opportunities.json'
import enOpportunities    from '@/i18n/locales/en/opportunities.json'
import { Eyebrow }        from '@/components/ui/Eyebrow'
import { Button }         from '@/components/ui/Button'
import { Reveal }         from '@/components/ui/Reveal'
import { Modal }          from '@/components/ui/Modal'
import { Tag }            from '@/components/ui/Tag'
import { OpportunityForm } from '@/components/opportunities/OpportunityForm'
import { opportunities, OPPORTUNITY_CATEGORIES, type Opportunity, type OpportunityCategory } from '@/content/opportunities'
import { useHydrated }    from '@/hooks/useHydrated'
import { formatEpisodeDate, isoDay } from '@/lib/formatDate'
import { toLang, type Lang } from '@/types/lang'

// Only this page uses the `opportunities` namespace: registered in its lazily loaded chunk,
// not in src/i18n/index.ts, so the main bundle doesn't carry it (D-16, like `legal`).
if (!i18n.hasResourceBundle('fr', 'opportunities')) {
  i18n.addResourceBundle('fr', 'opportunities', frOpportunities)
  i18n.addResourceBundle('en', 'opportunities', enOpportunities)
}

// One colour per category, never per opportunity. Categories aren't research areas: no topic colours.
const CATEGORY_TAG: Record<OpportunityCategory, 'copper' | 'teal' | 'default'> = {
  phd: 'copper', postdoc: 'teal', fac: 'teal', intern: 'default', ind: 'default', other: 'default',
}

const LABEL_CLS = 'text-[0.72rem] font-bold tracking-[0.13em] uppercase text-ink-muted'

export default function OpportunitiesPage() {
  const { t, i18n: { language } } = useTranslation('opportunities')
  const { t: tCommon } = useTranslation('common')
  const [formOpen, setFormOpen] = useState(false)
  const [filter, setFilter] = useState<OpportunityCategory | 'all'>('all')
  const lang = toLang(language)

  // The build date until hydration, then today: an opportunity closed since the build goes away (D-22)
  const hydrated = useHydrated()
  const today = hydrated ? isoDay(new Date()) : __BUILD_DATE__
  const { opportunities: listed, categories } = opportunities.view(lang, filter, today)
  const anyOpen = categories.length > 0

  const openForm = () => setFormOpen(true)
  // Stable identity: Modal's focus-trap effect depends on onClose
  const closeForm = useCallback(() => setFormOpen(false), [])
  const shareLabel = <>{t('hero.cta')} <span aria-hidden="true">→</span></>
  const steps = ['submission', 'review', 'publication'] as const

  return (
    <>
      <Helmet>
        <title>{t('meta.title')}</title>
        <meta name="description" content={t('meta.description')} />
      </Helmet>

      <main id="main">

        {/* ── HERO ──────────────────────────────────────────── */}
        <section className="pt-[clamp(52px,7vw,96px)] pb-[clamp(36px,5vw,60px)]">
          <div className="wrap grid grid-cols-[minmax(0,1.3fr)_minmax(0,0.7fr)] gap-[clamp(28px,5vw,80px)] items-end max-[900px]:grid-cols-1">
            <Reveal>
              <Eyebrow>{t('hero.eyebrow')}</Eyebrow>
              <h1 className="font-display font-semibold text-[clamp(2.4rem,5vw,4rem)] leading-[1.06] tracking-[-0.025em] text-ink mt-4 max-w-[20ch]">
                {t('hero.title')}
              </h1>
              <p className="text-[clamp(1.05rem,1.5vw,1.22rem)] leading-[1.6] text-ink-soft mt-[22px] max-w-[58ch]">
                {t('hero.lead')}
              </p>
              <div className="flex gap-[14px] flex-wrap mt-[30px]">
                <Button variant="accent" onClick={openForm}>{shareLabel}</Button>
              </div>
            </Reveal>
            <Reveal delay={0.1}>
              <p className={`${LABEL_CLS} mb-[14px]`}>{t('steps.label')}</p>
              <ol className="flex flex-wrap gap-2.5 items-center text-[0.9rem] text-ink-soft list-none p-0 m-0">
                {steps.map((step, i) => (
                  <li key={step} className="contents">
                    {i > 0 && <span aria-hidden="true" className="text-ink-muted">→</span>}
                    <span className="inline-flex items-center gap-[0.5em] py-[0.45em] px-[0.9em] border border-hairline-2 rounded-pill bg-surface font-medium">
                      <b className="font-display font-semibold text-[var(--accent-ink)]">{i + 1}</b>
                      {t(`steps.${step}`)}
                    </span>
                  </li>
                ))}
              </ol>
              <p className="text-ink-muted text-[0.9rem] mt-4">{t('steps.note')}</p>
            </Reveal>
          </div>
        </section>

        {/* ── LIST ──────────────────────────────────────────── */}
        <section id="opportunities" className="bg-bg-alt pt-[clamp(48px,6vw,80px)] pb-[clamp(64px,9vw,124px)] scroll-mt-[72px]">
          <div className="wrap">
            {anyOpen && (
              <div role="group" aria-labelledby="op-cat" className="flex flex-wrap items-center gap-2 mb-[clamp(24px,3vw,36px)]">
                <span id="op-cat" className={`${LABEL_CLS} mr-2`}>{t('list.label')}</span>
                {(['all', ...OPPORTUNITY_CATEGORIES] as const).map(key => {
                  const disabled = key !== 'all' && !categories.includes(key)
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setFilter(key)}
                      aria-pressed={filter === key}
                      disabled={disabled}
                      className={`px-[0.9em] py-[0.45em] rounded-pill text-[0.85rem] font-medium border transition-colors focus-visible:outline-none focus-visible:shadow-[var(--ring)] disabled:opacity-40 disabled:cursor-not-allowed ${
                        filter === key
                          ? 'bg-ink text-bg border-ink'
                          : 'border-hairline-2 text-ink-soft enabled:hover:border-ink-soft'
                      }`}
                    >
                      {key === 'all' ? t('list.all') : t(`categories.${key}.chip`)}
                    </button>
                  )
                })}
              </div>
            )}

            {listed.length > 0 ? (
              <ul className="list-none m-0 p-0 border-t border-hairline">
                {listed.map(o => <OpportunityRow key={o.id} o={o} lang={lang} />)}
              </ul>
            ) : (
              <p className="text-ink-muted py-7" role="status">{t(anyOpen ? 'list.empty' : 'list.none')}</p>
            )}
          </div>
        </section>

        {/* ── CTA BAND ──────────────────────────────────────── */}
        <section className="py-[clamp(48px,7vw,96px)]">
          <div className="wrap">
            <Reveal className="flex flex-wrap items-center justify-between gap-6 rounded-xl border border-hairline bg-surface p-[clamp(24px,4vw,48px)]">
              <div className="max-w-[60ch]">
                <h2 className="font-display font-semibold text-[clamp(1.6rem,2.8vw,2.2rem)] tracking-[-0.02em] text-ink">{t('cta.title')}</h2>
                <p className="text-ink-soft mt-3">{t('cta.body')}</p>
              </div>
              <Button variant="accent" onClick={openForm}>{shareLabel}</Button>
            </Reveal>
          </div>
        </section>

        <Modal
          isOpen={formOpen}
          onClose={closeForm}
          closeLabel={tCommon('close')}
          title={t('form.title')}
          tone="light"
        >
          <OpportunityForm onClose={closeForm} />
        </Modal>

      </main>
    </>
  )
}

function OpportunityRow({ o, lang }: { o: Opportunity; lang: Lang }) {
  const { t } = useTranslation('opportunities')
  const small = 'block text-[0.72rem] font-bold tracking-[0.1em] uppercase text-ink-muted mb-1'
  return (
    <li className="grid grid-cols-[150px_minmax(0,1fr)_170px_170px_auto] gap-x-[clamp(16px,2.5vw,32px)] gap-y-3 items-start py-[26px] border-b border-hairline max-[1000px]:grid-cols-[150px_minmax(0,1fr)] max-[560px]:grid-cols-1">
      <div><Tag variant={CATEGORY_TAG[o.category]}>{t(`categories.${o.category}.tag`)}</Tag></div>
      <div>
        <h3 className="font-display font-semibold text-[clamp(1.15rem,1.8vw,1.35rem)] leading-[1.3] tracking-[-0.01em] text-ink">
          <a href={o.url} target="_blank" rel="noopener noreferrer" className="hover:text-[var(--accent-ink)] transition-colors">{o.title}</a>
        </h3>
        <p className="mt-1.5 text-[0.88rem] font-semibold text-ink-muted">{o.organization} · {o.field}</p>
        <p className="mt-2 text-[0.95rem] text-ink-soft leading-[1.6]">{o.description}</p>
      </div>
      <div className="max-[1000px]:col-start-2 max-[560px]:col-start-1">
        <small className={small}>{t('list.location')}</small>
        <span className="text-[0.92rem] text-ink">{o.location}</span>
      </div>
      <div className="max-[1000px]:col-start-2 max-[560px]:col-start-1">
        <small className={small}>{t('list.deadline')}</small>
        <span className="text-[0.92rem] text-ink">
          {o.deadline.kind === 'rolling'
            ? t('list.rolling')
            : <time dateTime={o.deadline.date}>{formatEpisodeDate(o.deadline.date, lang)}</time>}
        </span>
      </div>
      <div className="max-[1000px]:col-start-2 max-[560px]:col-start-1">
        <a href={o.url} target="_blank" rel="noopener noreferrer" className="text-[0.9rem] font-semibold text-[var(--link)] hover:underline whitespace-nowrap">
          {t('list.view')} <span aria-hidden="true">↗</span>
        </a>
      </div>
    </li>
  )
}
