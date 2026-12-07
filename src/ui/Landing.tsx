import { lazy, Suspense, useCallback, useState, type FormEvent } from 'react'
import { useStore } from '../state/store'
import { t } from '../i18n/strings'
import { CEREMONY_AT, GRADUATES, findGraduateByStudentId, profileFromGraduate } from '../logic/stations'
import { useReducedMotion } from '../logic/useMotionPref'
import { Onboarding } from './Onboarding'
import { Icon } from './Icon'

const LandingScene = lazy(() => import('../scene/LandingScene').then((m) => ({ default: m.LandingScene })))

/**
 * First screen. A still of the stadium shows at once; the live 3D stadium fades in over it when
 * loaded. Sign-in and sign-up sit in a panel on the right (stacked under the scene on phones).
 * Sign-in looks the student ID up in the sample graduates file; sign-up asks the onboarding questions.
 */
export function Landing({ gl }: { gl: boolean }) {
  const lang = useStore((s) => s.settings.lang)
  const setSettings = useStore((s) => s.setSettings)
  const reduced = useReducedMotion()
  const [tab, setTab] = useState<'login' | 'signup'>('login')
  const [ready, setReady] = useState(false)
  const [studentId, setStudentId] = useState('')
  const [error, setError] = useState(false)
  const onReady = useCallback(() => setReady(true), [])

  const days = Math.ceil((CEREMONY_AT - Date.now()) / 86_400_000)
  const countdown = days > 0 ? t(lang, 'countdown', { d: days }) : days === 0 ? t(lang, 'countdownToday') : t(lang, 'countdownPast')

  const login = (e: FormEvent) => {
    e.preventDefault()
    const g = findGraduateByStudentId(studentId)
    if (!g) {
      setError(true)
      return
    }
    useStore.getState().setProfile(profileFromGraduate(g))
  }

  return (
    <div className="landing">
      <div className={`landing__scene${ready ? ' is-ready' : ''}`}>
        <img className="landing__poster" src="/img/landing-poster.jpg" alt="" decoding="async" fetchPriority="high" />
        {gl && (
          <Suspense fallback={null}>
            <LandingScene onReady={onReady} still={reduced} />
          </Suspense>
        )}
        <div className="landing__hero">
          <p className="landing__eyebrow">
            {t(lang, 'appName')} · {t(lang, 'batch')}
          </p>
          <h1>{t(lang, 'landingTitle')}</h1>
          <p className="landing__body">{t(lang, 'landingBody')}</p>
          <span className="landing__count" role="timer" aria-live="off">
            <Icon name="cap" /> {countdown}
          </span>
        </div>
      </div>

      <aside className="landing__panel" aria-labelledby="landing-tabs-label">
        <div className="onboard__top">
          <span className="brand-mark" aria-hidden="true">
            <span />
          </span>
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => setSettings({ lang: lang === 'ar' ? 'en' : 'ar' })}>
            {t(lang, 'language')}
          </button>
        </div>
        <div className="landing__welcome">
          <h2 id="landing-tabs-label">{t(lang, 'welcomeTitle')}</h2>
          <p className="muted">{t(lang, 'welcomeBody')}</p>
        </div>
        <div className="seg landing__tabs" role="tablist">
          {(['login', 'signup'] as const).map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              id={`tab-${k}`}
              aria-selected={tab === k}
              aria-controls={`panel-${k}`}
              className={`seg__opt${tab === k ? ' is-on' : ''}`}
              onClick={() => setTab(k)}
            >
              {t(lang, k === 'login' ? 'tabLogin' : 'tabSignup')}
            </button>
          ))}
        </div>

        {tab === 'login' ? (
          <form id="panel-login" role="tabpanel" aria-labelledby="tab-login" className="landing__form" onSubmit={login}>
            <label className="field">
              <span>{t(lang, 'studentId')}</span>
              <input
                value={studentId}
                onChange={(e) => {
                  setStudentId(e.target.value)
                  setError(false)
                }}
                inputMode="text"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                dir="ltr"
                placeholder="s2020xxxxx"
                aria-invalid={error}
                aria-describedby="login-hint"
              />
            </label>
            {error && (
              <p className="note note--warn" role="alert">
                <Icon name="alert" size={18} /> {t(lang, 'loginNotFound')}
              </p>
            )}
            <button type="submit" className="btn btn--primary btn--block">
              {t(lang, 'loginBtn')}
            </button>
            <p id="login-hint" className="fine">
              {t(lang, 'loginHint', { id: GRADUATES[0].student_id })}
            </p>
          </form>
        ) : (
          <div id="panel-signup" role="tabpanel" aria-labelledby="tab-signup">
            <Onboarding embedded editing={false} onDone={() => {}} />
          </div>
        )}
      </aside>
    </div>
  )
}
