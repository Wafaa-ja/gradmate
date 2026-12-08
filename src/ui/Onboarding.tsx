import { useState, type FormEvent } from 'react'
import { useStore, type Profile } from '../state/store'
import { t } from '../i18n/strings'
import { COLLEGE_LIST } from '../data/colleges'
import { matchGraduate } from '../logic/stations'
import type { CollegeCode, DegreeLevel, Gender } from '../data/types'

/** Asked once. Everything after is personalised from these four answers. */
export function Onboarding({ onDone, editing, embedded = false }: { onDone: () => void; editing: boolean; embedded?: boolean }) {
  const lang = useStore((s) => s.settings.lang)
  const setSettings = useStore((s) => s.setSettings)
  const current = useStore((s) => s.profile)
  const [name, setName] = useState(current?.name ?? '')
  const [gender, setGender] = useState<Gender>(current?.gender ?? 'male')
  const [college, setCollege] = useState<CollegeCode>(current?.college ?? 'CCM')
  const [degree, setDegree] = useState<DegreeLevel>(current?.degree ?? 'bachelor')
  const [resident, setResident] = useState(current?.resident ?? false)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const g = matchGraduate({ gender, college, degree })
    const p: Profile = { name: name.trim().slice(0, 80), gender, college, degree, graduateId: g?.graduate_id ?? null, resident }
    useStore.getState().setProfile(p)
    onDone()
  }

  const form = (
      <form className={embedded ? 'landing__form' : 'onboard__card'} onSubmit={submit}>
        {!embedded && (
        <>
        <div className="onboard__top">
          <span className="brand-mark" aria-hidden="true">
            <span />
          </span>
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => setSettings({ lang: lang === 'ar' ? 'en' : 'ar' })}>
            {t(lang, 'language')}
          </button>
        </div>
        <p className="eyebrow">
          {t(lang, 'appName')} · {t(lang, 'batch')}
        </p>
        <h1 id="onboard-title">{t(lang, 'welcomeTitle')}</h1>
        <p className="muted">{t(lang, 'welcomeBody')}</p>
        </>
        )}

        <label className="field">
          <span>{t(lang, 'name')}</span>
          <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" maxLength={80} />
        </label>

        <fieldset className="field">
          <legend>{t(lang, 'gender')}</legend>
          <div className="seg">
            {(['male', 'female'] as const).map((g) => (
              <label key={g} className={`seg__opt${gender === g ? ' is-on' : ''}`}>
                <input type="radio" name="gender" value={g} checked={gender === g} onChange={() => setGender(g)} />
                {t(lang, g)}
              </label>
            ))}
          </div>
        </fieldset>

        <label className="field">
          <span>{t(lang, 'college')}</span>
          <select value={college} onChange={(e) => setCollege(e.target.value as CollegeCode)}>
            {COLLEGE_LIST.map((c) => (
              <option key={c.code} value={c.code}>
                {lang === 'ar' ? c.ar : c.en}
              </option>
            ))}
          </select>
        </label>

        <fieldset className="field">
          <legend>{t(lang, 'degree')}</legend>
          <div className="seg">
            {(['bachelor', 'graduate'] as const).map((d) => (
              <label key={d} className={`seg__opt${degree === d ? ' is-on' : ''}`}>
                <input type="radio" name="degree" value={d} checked={degree === d} onChange={() => setDegree(d)} />
                {t(lang, d)}
              </label>
            ))}
          </div>
        </fieldset>

        {/* signed-in graduates get this from the KFUPM portal; the manual sign-up asks it */}
        <fieldset className="field">
          <legend>{t(lang, 'residency')}</legend>
          <div className="seg">
            {([true, false] as const).map((r) => (
              <label key={String(r)} className={`seg__opt${resident === r ? ' is-on' : ''}`}>
                <input type="radio" name="resident" checked={resident === r} onChange={() => setResident(r)} />
                {t(lang, r ? 'residentYes' : 'residentNo')}
              </label>
            ))}
          </div>
        </fieldset>

        <button type="submit" className="btn btn--primary btn--block">
          {embedded ? t(lang, 'signupBtn') : `${editing ? '✓ ' : ''}${t(lang, 'start')}`}
        </button>
        <p className="fine">{t(lang, 'sampleNote')}</p>
      </form>
  )

  if (embedded) return form
  return (
    <div className="onboard" role="dialog" aria-modal="true" aria-labelledby="onboard-title">
      {form}
    </div>
  )
}
