import { useState, type FormEvent } from 'react'
import { useStore } from '../state/store'
import { t } from '../i18n/strings'
import { CEREMONY_AT, GRADUATES, findGraduateByStudentId, profileFromGraduate } from '../logic/stations'
import { Onboarding } from './Onboarding'
import { Icon } from './Icon'

/**
 * First screen: the night render of the ceremony with a slow push-in, and sign-in / sign-up in a
 * panel on the right (stacked under the picture on phones). After sign-in the same picture becomes
 * the curtain that fades into the 3D map (LandingCurtain in App).
 * Sign-in looks the student ID up in the sample graduates file; sign-up asks the onboarding questions.
 */
export function Landing() {
  const lang = useStore((s) => s.settings.lang)
  const setSettings = useStore((s) => s.setSettings)
  const [tab, setTab] = useState<'login' | 'signup'>('login')
  const [studentId, setStudentId] = useState('')
  const [error, setError] = useState(false)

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
      <div className="landing__scene">
        <CeremonyPicture className="landing__poster" />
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
        <button type="button" className="btn btn--secondary btn--block pl-entry" onClick={() => useStore.getState().setLettersOpen(true)}>
          <Icon name="mail" /> {t(lang, 'plTitle')}
        </button>
      </aside>
    </div>
  )
}

/** The ceremony render (stage, procession carpet, seats). WebP with a JPEG fallback. */
export function CeremonyPicture({ className }: { className?: string }) {
  return (
    <picture>
      <source srcSet="/img/landing-ceremony.webp" type="image/webp" />
      <img className={className} src="/img/landing-ceremony.jpg" alt="" width={1200} height={675} decoding="async" fetchPriority="high" />
    </picture>
  )
}
