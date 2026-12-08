import { useMemo } from 'react'
import { Icon } from '../ui/Icon'
import { stationIcon } from '../ui/stationIcon'
import { NODES, LOTS, BUILDINGS } from '../data/campus'
import { anchorRef } from './anchors'
import { useStore } from '../state/store'
import { STATIONS, nowMs, resolveDestination, stationState, todayStation } from '../logic/stations'
import { viewStation } from '../logic/localize'
import { isTap } from '../logic/gesture'
import { selectStation } from '../logic/actions'
import { t } from '../i18n/strings'

/**
 * DOM overlay rendered NEXT TO the canvas (not inside it).
 * Station markers: real DOM buttons (keyboard focusable, screen-reader labelled, ≥48 px hit
 * area) projected onto the 3D map. They act only on a genuine tap — a drag or pinch that starts
 * or ends on a marker never selects it (see logic/gesture.ts).
 */
export function MarkerLayer() {
  const profile = useStore((s) => s.profile)
  const lang = useStore((s) => s.settings.lang)
  const completed = useStore((s) => s.completed)
  const dateOverride = useStore((s) => s.dateOverride)
  const dest = useStore((s) => s.destStationId)
  const navStatus = useStore((s) => s.navStatus)

  const items = useMemo(() => {
    if (!profile) return []
    const now = nowMs(dateOverride)
    const today = todayStation(now)
    const out: { id: string; order: number; title: string; x: number; y: number; z: number; state: string; approx: boolean; place: string }[] = []
    const seen = new Map<string, number>()
    for (const s of STATIONS) {
      const r = resolveDestination(s.id, profile)
      if (!r) continue
      const at = r.dest.markerNode ?? r.node
      const n = NODES[at]
      // stations sharing a node stack upwards instead of overlapping
      const k = seen.get(at) ?? 0
      seen.set(at, k + 1)
      out.push({
        id: s.id,
        order: s.order,
        title: viewStation(s, lang, profile.gender).title,
        x: n.x,
        y: (n.y ?? 0) + 6 + k * 7,
        z: n.z,
        state: stationState(s, now, completed, today),
        approx: r.dest.approx,
        place: r.dest.label[lang],
      })
    }
    return out
  }, [profile, lang, completed, dateOverride])

  const stateLabel: Record<string, string> = {
    done: t(lang, 'stateDone'),
    today: t(lang, 'stateToday'),
    open: t(lang, 'stateOpen'),
    upcoming: t(lang, 'stateUpcoming'),
    closed: t(lang, 'stateClosed'),
  }

  return (
    <div className="anchors" aria-label={t(lang, 'stationMap')} role="group">
      {items.map((m) => {
        const active = dest === m.id && (navStatus === 'moving' || navStatus === 'arrived')
        return (
          <div key={m.id} className="anchor" ref={anchorRef(`st:${m.id}`, m.x, m.y, m.z)}>
            <button
              type="button"
              className={`marker marker--${m.state}${active ? ' marker--active' : ''}`}
              aria-label={`${m.title} — ${m.place} (${stateLabel[m.state]})${m.approx ? ` — ${t(lang, 'approxBadge')}` : ''}`}
              onClick={(e) => {
                if (!isTap(e)) return
                selectStation(m.id)
              }}
            >
              <span className="marker__num" aria-hidden="true">
                <Icon name={m.state === 'done' ? 'check' : stationIcon(m.id)} size={18} />
              </span>
              <span className="marker__title" aria-hidden="true">
                {m.title}
                {m.approx && <em> · {t(lang, 'approxBadge')}</em>}
              </span>
            </button>
          </div>
        )
      })}
      <Landmarks />
      <ProcessionLabels />
    </div>
  )
}

/** metres from the camera within which the procession labels appear */
const ROUTE_NEAR = 430

/** The three names on the official procession route image, shown once the stadium fills the view. */
function ProcessionLabels() {
  const lang = useStore((s) => s.settings.lang)
  return (
    <>
      {[
        { id: 'start', node: 'pr_start', y: 15, key: 'routeStart' as const },
        { id: 'gate', node: 'pgate', y: 15, key: 'routeGate' as const },
        { id: 'exit', node: 'pexit', y: 5, key: 'routeExit' as const },
      ].map((l) => (
        <div key={l.id} className="anchor anchor--label anchor--route" ref={anchorRef(`pr:${l.id}`, NODES[l.node].x, l.y, NODES[l.node].z, ROUTE_NEAR)}>
          <div className="map-label map-label--route">{t(lang, l.key)}</div>
        </div>
      ))}
    </>
  )
}

type Amenity = 'restroom' | 'prayer'
const AMENITIES: Record<string, Amenity[] | undefined> = { b60: ['restroom', 'prayer'] }
/** metres from the camera at which the amenity icons also get their names */
const AMENITY_NEAR = 95

/** Non-interactive landmark labels from the gates map (gates, stage, parkings). */
function Landmarks() {
  const lang = useStore((s) => s.settings.lang)
  const labels = useMemo<{ p: number[]; ar: string; en: string; amenities?: Amenity[] }[]>(
    () => [
      { p: [-55.8, 9, -54], ar: 'البوابة 1 — الغربية', en: 'Gate 1 — West' },
      { p: [58.2, 9, -53.5], ar: 'البوابة 2 — الشمالية', en: 'Gate 2 — North' },
      { p: [48.1, 9, 54.8], ar: 'البوابة 3 — الشرقية', en: 'Gate 3 — East' },
      { p: [-48, 9, 54.8], ar: 'البوابة 4 — الجنوبية', en: 'Gate 4 — South' },
      { p: [-53, 13, 0], ar: 'المنصة', en: 'Stage' },
      // behind the stage screen, one on each side
      { p: [-78, 8, -12], ar: '', en: 'stage-restroom', amenities: ['restroom'] },
      { p: [-78, 8, 12], ar: '', en: 'stage-prayer', amenities: ['prayer'] },
      ...LOTS.map((l) => ({ p: [l.x, 3, l.z], ar: l.label.ar, en: l.label.en })),
      ...BUILDINGS.map((b) => ({ p: [b.x, b.h + 4, b.z], ar: b.label.ar, en: b.label.en, amenities: AMENITIES[b.id] })),
    ],
    [],
  )
  return (
    <>
      {labels.map((l) => {
        const { amenities } = l
        return (
          <div key={l.en} className="anchor anchor--label" ref={anchorRef(`lb:${l.en}`, l.p[0], l.p[1], l.p[2], amenities && AMENITY_NEAR)} aria-hidden={!amenities}>
            {l.ar && <div className="map-label">{lang === 'ar' ? l.ar : l.en}</div>}
            {amenities && (
              <div className="amenities">
                {amenities.map((a) => (
                  <span key={a} className="amenity" role="img" aria-label={t(lang, a)}>
                    <Icon name={a} size={14} />
                    <span className="amenity__name" aria-hidden="true">
                      {t(lang, a)}
                    </span>
                  </span>
                ))}
              </div>
            )}
          </div>
        )
      })}
    </>
  )
}
