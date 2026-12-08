import { useEffect, useRef } from 'react'
import { useStore, type Profile } from '../state/store'
import { t, fmtDate, fmtTime, type Key } from '../i18n/strings'
import { DAY_LINES, DAY_PLACES, routeFor } from '../data/ceremonyDay'
import { CEREMONY_AT } from '../logic/stations'
import { dayPlayer } from '../logic/dayPlayer'
import type { DayPlan, DayStep, StepId } from '../logic/dayPlan'
import type { Lang } from '../data/types'
import { Icon } from './Icon'
import { useStadiumView } from '../stadium/state'

const ICON: Record<StepId, string> = {
  pickup: 'car',
  bus: 'bus',
  enter: 'gate',
  seat: 'seat',
  procession: 'flag',
  exit: 'exit',
}

/** The words for one step, in the graduate's grammatical gender (Arabic imperatives differ). */
export function stepText(step: DayStep, plan: DayPlan, profile: Profile, lang: Lang): { title: string; detail: string; time: string | null } {
  const g = profile.gender === 'female' ? 'F' : 'M'
  const line = DAY_LINES[plan.route.line].label[lang]
  const place = step.place[lang]
  const clock = step.at ? fmtTime(step.at, lang) : ''
  const time = step.at ? t(lang, step.before ? 'dayBefore' : step.id === 'pickup' ? 'dayFrom' : 'dayAt', { time: clock }) : null
  const title = t(lang, `day_${step.id}${g}` as Key, { place, line })
  switch (step.id) {
    case 'pickup': {
      const start = DAY_PLACES[plan.route.start].label[lang]
      return { title, detail: t(lang, profile.resident ? 'day_pickupHome' : 'day_pickupCar', { start, time: clock }), time }
    }
    case 'bus':
    case 'enter':
      return { title, detail: t(lang, step.id === 'bus' ? 'day_busDetail' : 'day_enterDetail', { time: time ?? '' }), time }
    case 'procession':
      return {
        title,
        detail: plan.marchOrder ? t(lang, 'day_processionDetail', { time: clock, order: plan.marchOrder }) : t(lang, 'day_processionStart', { time: clock }),
        time,
      }
    default:
      return { title, detail: t(lang, `day_${step.id}Detail` as Key, { place }), time }
  }
}

/** Launch button for the run-through (HUD and station sheets). */
export function DayCta({ compact = false }: { compact?: boolean }) {
  const lang = useStore((s) => s.settings.lang)
  const profile = useStore((s) => s.profile)
  const webglFailed = useStore((s) => s.webglFailed)
  if (!profile || webglFailed) return null
  const start = DAY_PLACES[routeFor(profile.gender, profile.resident).start].label[lang]
  return (
    <button type="button" className={`daycta${compact ? ' daycta--compact' : ''}`} onClick={() => void dayPlayer.start()}>
      <span className="daycta__icon" aria-hidden="true">
        <Icon name="play" size={16} />
      </span>
      <span className="daycta__txt">
        <strong>{t(lang, 'dayCta')}</strong>
        {!compact && <small>{t(lang, 'dayCtaSub', { start })}</small>}
      </span>
    </button>
  )
}

/**
 * The run-through's control panel: the current step in words (live region), the whole day as a
 * strip of steps that can be jumped to, and previous / play-pause / next. Replaces the HUD's
 * bottom bar while the day is playing.
 */
export function DayPanel() {
  const lang = useStore((s) => s.settings.lang)
  const profile = useStore((s) => s.profile)!
  const day = useStore((s) => s.day)!
  const plan = dayPlayer.plan
  const strip = useRef<HTMLOListElement>(null)

  useEffect(() => {
    const el = strip.current?.querySelector<HTMLElement>('[aria-current="step"]')
    el?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' })
  }, [day.step])

  useEffect(() => {
    // Escape ends the run-through, except while "Find my seat" is open (Escape closes that)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !useStadiumView.getState().open && dayPlayer.stop()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  if (!plan) return null
  const step = plan.steps[day.step]
  const now = stepText(step, plan, profile, lang)
  const icon = (id: StepId) => (id === 'pickup' && profile.resident ? 'home' : ICON[id])

  return (
    <section
      className="daypanel"
      aria-label={`${t(lang, 'dayTitle')} · ${fmtDate(CEREMONY_AT, lang, false)}`}
      style={{ ['--busline' as string]: day.lineColor }}
    >
      <div className="daypanel__now" aria-live="polite" aria-atomic="true">
        <span className="daypanel__badge" aria-hidden="true">
          <Icon name={icon(step.id)} size={18} />
        </span>
        <div className="daypanel__words">
          <strong>
            <span className="sr-only">{t(lang, 'dayStepOf', { n: day.step + 1, total: plan.steps.length })}: </span>
            {now.title}
          </strong>
          {now.detail && <span>{now.detail}</span>}
        </div>
        {now.time && <span className="daypanel__time">{now.time}</span>}
        <button type="button" className="icon-btn icon-btn--flat daypanel__close" onClick={() => dayPlayer.stop()} aria-label={t(lang, 'dayEnd')} title={t(lang, 'dayEnd')}>
          <Icon name="close" size={18} />
        </button>
      </div>

      <div className="daypanel__bar">
        <button type="button" className="icon-btn icon-btn--flat" onClick={() => dayPlayer.prev()} disabled={day.step === 0} aria-label={t(lang, 'dayPrev')}>
          <Icon name="arrowPrev" size={18} />
        </button>
        <ol className="daypanel__steps" ref={strip} aria-label={t(lang, 'dayStepsLabel')}>
          {plan.steps.map((s, i) => {
            const words = stepText(s, plan, profile, lang)
            const state = i < day.step ? 'done' : i === day.step ? 'now' : 'next'
            return (
              <li key={s.id}>
                <button
                  type="button"
                  className={`dstep dstep--${state}`}
                  aria-current={i === day.step ? 'step' : undefined}
                  aria-label={`${i + 1}. ${words.title}${words.time ? ` — ${words.time}` : ''}`}
                  title={words.title}
                  onClick={() => dayPlayer.jump(i)}
                >
                  <span className="dstep__dot" aria-hidden="true">
                    {state === 'done' ? <Icon name="check" size={12} /> : <Icon name={icon(s.id)} size={13} />}
                  </span>
                </button>
              </li>
            )
          })}
        </ol>
        <button
          type="button"
          className="daypanel__play"
          onClick={() => dayPlayer.togglePause()}
          aria-label={t(lang, day.finished ? 'dayReplay' : day.playing ? 'dayPause' : 'dayPlay')}
          title={t(lang, day.finished ? 'dayReplay' : day.playing ? 'dayPause' : 'dayPlay')}
        >
          <Icon name={day.finished ? 'skip' : day.playing ? 'pause' : 'play'} size={18} />
        </button>
        <button type="button" className="icon-btn icon-btn--flat" onClick={() => dayPlayer.next()} disabled={day.step >= plan.steps.length - 1} aria-label={t(lang, 'dayNext')}>
          <Icon name="arrowNext" size={18} />
        </button>
      </div>
      <p className="sr-only">{t(lang, 'dayApprox')}</p>
    </section>
  )
}
