import { Component, Suspense, useEffect, useState, type ReactNode } from 'react'
import { Canvas } from '@react-three/fiber'
import { useStore } from '../state/store'
import { t, fmtDate } from '../i18n/strings'
import { CEREMONY_AT } from '../logic/stations'
import { guestGate } from '../logic/invites'
import type { SharedSeat as Shared } from '../logic/shareSeat'
import { useReducedMotion } from '../logic/useMotionPref'
import { webglAvailable } from '../logic/webgl'
import { findSeat, zoneLabel, type SeatingData } from './model'
import { StadiumScene } from './StadiumScene'
import './stadium.css'

class Boundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

/** What a family sees from a seat link: the seat, their gate, and the same stadium model to look around. */
export default function SharedSeat({ seat, onClose }: { seat: Shared; onClose: () => void }) {
  const lang = useStore((s) => s.settings.lang)
  const reduced = useReducedMotion()
  const [data, setData] = useState<SeatingData | null>(null)
  const [failed, setFailed] = useState(() => !webglAvailable())
  const [mode, setMode] = useState<'overview' | 'seat'>('overview')

  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
  }, [lang])
  useEffect(() => {
    fetch('/models/stadium-v04/seats.json')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('seats'))))
      .then(setData)
      .catch(() => setFailed(true))
  }, [])

  const chair = data ? findSeat(data, seat.zone, seat.row, seat.number) : null
  const no3d = <p role="status">{t(lang, 'sharedNo3d')}</p>
  return (
    <main className="shared">
      <div className="shared__in">
        <h1>{t(lang, 'sharedTitle', { name: seat.name })}</h1>
        <p>{fmtDate(CEREMONY_AT, lang)}</p>
        <dl className="shared__facts">
          <div className="is-wide">
            <dt>{t(lang, 'zone')}</dt>
            <dd>{zoneLabel(seat.zone, lang === 'ar')}</dd>
          </div>
          <div>
            <dt>{t(lang, 'row')}</dt>
            <dd>{seat.row}</dd>
          </div>
          <div>
            <dt>{t(lang, 'seatNo')}</dt>
            <dd>{seat.number}</dd>
          </div>
          <div className="is-wide">
            <dt>{t(lang, 'sharedGates')}</dt>
            {seat.guests.map((g) => (
              <dd key={g}>
                {seat.guests.length > 1 && `${t(lang, `guestCat_${g}`)}: `}
                {guestGate(g, lang)}
              </dd>
            ))}
          </div>
        </dl>
        <p>{t(lang, 'sharedArrive')}</p>

        {failed ? (
          no3d
        ) : (
          <>
            <div className="shared__view">
              {data && (
                <Boundary fallback={no3d}>
                  <Suspense fallback={null}>
                    <Canvas dpr={[1, 1.5]} camera={{ position: [90, 130, 95], fov: 50, near: 0.015, far: 1000 }}>
                      <StadiumScene data={data} selected={chair} zone={seat.zone} mode={mode} onSelect={() => {}} onZone={() => {}} reduced={reduced} mine={seat.zone} label={t(lang, 'sharedSeatTag', { name: seat.name, row: seat.row, seat: seat.number })} />
                    </Canvas>
                  </Suspense>
                </Boundary>
              )}
            </div>
            {data && !chair && <p>{t(lang, 'sharedNoSeat')}</p>}
            <div className="seg seg--sm">
              {(['overview', 'seat'] as const).map((m) => (
                <button key={m} type="button" className={`btn btn--sm ${mode === m ? 'btn--primary' : 'btn--ghost'}`} aria-pressed={mode === m} disabled={m === 'seat' && !chair} onClick={() => setMode(m)}>
                  {t(lang, m === 'seat' ? 'sharedFromSeat' : 'sharedOverview')}
                </button>
              ))}
            </div>
          </>
        )}

        <p className="fine">{t(lang, 'sharedSample')}</p>
        <button type="button" className="btn btn--ghost" onClick={() => useStore.getState().setSettings({ lang: lang === 'ar' ? 'en' : 'ar' })}>
          {lang === 'ar' ? 'English' : 'العربية'}
        </button>
        <button type="button" className="btn btn--secondary" onClick={onClose}>
          {t(lang, 'sharedOpenApp')}
        </button>
      </div>
    </main>
  )
}
