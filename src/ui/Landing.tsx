import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useStore } from '../state/store'
import { t } from '../i18n/strings'
import { GRADUATES, findGraduateByStudentId, profileFromGraduate } from '../logic/stations'
import { COLLEGES } from '../data/colleges'
import type { Graduate } from '../data/types'
import { Onboarding } from './Onboarding'
import { Icon } from './Icon'
import './landing.css'

/**
 * First screen. The stadium render fills the page and tilts in 3D with the pointer (a slow drift on
 * touch screens, nothing with reduced motion). Sign-in sits in the top bar and opens a mock of the
 * KFUPM Portal: for the demo it looks the student ID up in the sample graduates file (mock data);
 * the real portal (SSO) is connected later behind the same button.
 */
export function Landing() {
  const lang = useStore((s) => s.settings.lang)
  const [portal, setPortal] = useState<null | 'login' | 'signup'>(null)
  const root = useRef<HTMLDivElement>(null)

  useTilt(root)

  return (
    <div className="lp" ref={root}>
      <div className="lp__world" aria-hidden="true">
        <div className="lp__stage">
          <CeremonyPicture className="lp__img" />
          <div className="lp__glow" />
        </div>
      </div>
      <div className="lp__shade" aria-hidden="true" />

      <header className="lp__top">
        <button type="button" className="lp__btn lp__btn--letters" onClick={() => useStore.getState().setLettersOpen(true)}>
          <Icon name="mail" /> {t(lang, 'plTitle')}
        </button>
        <button type="button" className="lp__btn lp__btn--solid" onClick={() => setPortal('login')}>
          {t(lang, 'portalSignIn')}
        </button>
      </header>

      <main className="lp__hero">
        <h1 className="lp__title">{t(lang, 'landingHead')}</h1>
        <p className="lp__sub">{t(lang, 'landingClass')}</p>
      </main>

      {portal && <PortalDialog initial={portal} onClose={() => setPortal(null)} />}
    </div>
  )
}

/** Pointer-driven 3D tilt, smoothed. Writes CSS variables only, so React never re-renders. */
function useTilt(ref: React.RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const el = ref.current
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let tx = 0
    let ty = 0
    let x = 0
    let y = 0
    let raf = 0
    let touch = !matchMedia('(hover: hover)').matches
    const t0 = performance.now()
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      touch = false
      const r = el.getBoundingClientRect()
      tx = ((e.clientX - r.left) / r.width) * 2 - 1
      ty = ((e.clientY - r.top) / r.height) * 2 - 1
    }
    const tick = (now: number) => {
      if (touch) {
        // no hover: a slow figure-eight drift keeps the depth alive
        const s = (now - t0) / 1000
        tx = Math.sin(s * 0.35) * 0.6
        ty = Math.sin(s * 0.22) * 0.4
      }
      x += (tx - x) * 0.06
      y += (ty - y) * 0.06
      el.style.setProperty('--px', x.toFixed(4))
      el.style.setProperty('--py', y.toFixed(4))
      raf = requestAnimationFrame(tick)
    }
    el.addEventListener('pointermove', onMove)
    raf = requestAnimationFrame(tick)
    return () => {
      el.removeEventListener('pointermove', onMove)
      cancelAnimationFrame(raf)
    }
  }, [ref])
}

/**
 * Sample graduates to try the demo with: one per ceremony-day route (man / woman × living off /
 * on campus, from the portal record), and a postgraduate.
 */
const ROUTES = [
  { key: 'demoMaleOff', female: false, resident: false },
  { key: 'demoMaleOn', female: false, resident: true },
  { key: 'demoFemaleOff', female: true, resident: false },
  { key: 'demoFemaleOn', female: true, resident: true },
] as const
const routeKey = (g: Graduate) => ROUTES.find((r) => r.female === (g.gender === 'أنثى') && r.resident === g.kfupm_resident)?.key
const DEMO: Graduate[] = [
  ...ROUTES.map((r) => GRADUATES.find((g) => (g.gender === 'أنثى') === r.female && g.kfupm_resident === r.resident)),
  GRADUATES.find((g) => g.degree !== 'بكالوريوس'),
  // the team's two Computing & Mathematics accounts
  GRADUATES.find((g) => g.student_id === 's202231458'), // زياد المشعل · علوم الحاسب
  GRADUATES.find((g) => g.student_id === 's202231467'), // أنس العماري · هندسة البرمجيات
].filter((g, i, a): g is Graduate => !!g && a.indexOf(g) === i)

/**
 * Mock of the KFUPM Portal sign-in. Demo only: no password, the student ID is looked up in
 * src/data/graduates.json. Replace `signIn` with the portal's SSO redirect when it is available.
 */
function PortalDialog({ initial, onClose }: { initial: 'login' | 'signup'; onClose: () => void }) {
  const lang = useStore((s) => s.settings.lang)
  const [tab, setTab] = useState(initial)
  const [studentId, setStudentId] = useState('')
  const [error, setError] = useState(false)
  const [busy, setBusy] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [busy, onClose])
  useEffect(() => {
    if (tab === 'login') input.current?.focus()
  }, [tab])

  const signIn = (id: string) => {
    const g = findGraduateByStudentId(id)
    if (!g) {
      setError(true)
      input.current?.focus()
      return
    }
    setBusy(true)
    // a short "talking to the portal" beat, so the mock feels like the real round trip
    setTimeout(() => useStore.getState().setProfile(profileFromGraduate(g)), 700)
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    signIn(studentId)
  }

  return (
    <div className="pscrim" onClick={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <section className="portal" role="dialog" aria-modal="true" aria-labelledby="portal-title">
        <header className="portal__head">
          <span className="lp__mark" aria-hidden="true">
            <Icon name="cap" size={18} />
          </span>
          <div className="portal__name">
            <h2 id="portal-title">{t(lang, 'portalTitle')}</h2>
            <span className="portal__demo">{t(lang, 'demoBadge')}</span>
          </div>
          <button type="button" className="portal__x" onClick={onClose} aria-label={t(lang, 'close')} disabled={busy}>
            <Icon name="close" />
          </button>
        </header>

        <div className="portal__tabs" role="tablist">
          {(['login', 'signup'] as const).map((k) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'is-on' : ''} onClick={() => setTab(k)} disabled={busy}>
              {t(lang, k === 'login' ? 'tabLogin' : 'newGrad')}
            </button>
          ))}
        </div>

        {tab === 'login' ? (
          <form className="portal__body" onSubmit={submit}>
            <label className="field">
              <span>{t(lang, 'studentId')}</span>
              <input
                ref={input}
                value={studentId}
                onChange={(e) => {
                  setStudentId(e.target.value)
                  setError(false)
                }}
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                dir="ltr"
                placeholder="s2020xxxxx"
                aria-invalid={error}
                disabled={busy}
              />
            </label>
            {error && (
              <p className="note note--warn" role="alert">
                <Icon name="alert" size={18} /> {t(lang, 'loginNotFound')}
              </p>
            )}
            <button type="submit" className="lp__btn lp__btn--solid lp__btn--block" disabled={busy} aria-busy={busy}>
              {busy ? t(lang, 'connecting') : t(lang, 'loginBtn')}
            </button>

            <p className="portal__label">{t(lang, 'demoAccounts')}</p>
            <ul className="portal__demo-list">
              {DEMO.map((g) => (
                <li key={g.student_id}>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setStudentId(g.student_id)
                      signIn(g.student_id)
                    }}
                  >
                    <strong>{g.name}</strong>
                    <span>
                      {COLLEGES[g.college_code]?.[lang] ?? g.college} · {g.degree}
                      {routeKey(g) && <> · {t(lang, routeKey(g)!)}</>}
                    </span>
                    <code dir="ltr">{g.student_id}</code>
                  </button>
                </li>
              ))}
            </ul>
            <p className="portal__note">{t(lang, 'portalNote')}</p>
          </form>
        ) : (
          <div className="portal__body">
            <Onboarding embedded editing={false} onDone={() => {}} />
          </div>
        )}
      </section>
    </div>
  )
}

/** The stadium render used on the landing and as the curtain into the map. */
export function CeremonyPicture({ className }: { className?: string }) {
  return <img className={className} src="/img/landing-stadium.webp" alt="" width={1200} height={800} decoding="async" fetchPriority="high" />
}
