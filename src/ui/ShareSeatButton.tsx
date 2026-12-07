import { useStore } from '../state/store'
import { t } from '../i18n/strings'
import { graduateOf } from '../logic/stations'
import { seatLink } from '../logic/shareSeat'
import { profileZone, type Seat } from '../stadium/model'
import { Icon } from './Icon'

/** One tap: the phone's share sheet, or the link copied. `seat` defaults to the graduate's record. */
export function ShareSeatButton({ className, seat }: { className: string; seat?: Seat }) {
  const lang = useStore((s) => s.settings.lang)
  const profile = useStore((s) => s.profile)
  const guests = useStore((s) => s.guests)
  if (!profile) return null
  const record = graduateOf(profile)
  const row = seat?.row ?? record?.seat_row
  const number = seat?.number ?? record?.seat_number
  if (!row || !number) return null

  const share = async () => {
    const url = seatLink(window.location.origin + window.location.pathname, {
      name: profile.name,
      zone: seat?.zone ?? profileZone(profile),
      row,
      number,
      guests: guests.map((g) => g.category),
    })
    const toast = useStore.getState().toast
    try {
      if (navigator.share) return await navigator.share({ text: t(lang, 'shareText'), url })
      await navigator.clipboard.writeText(url)
      toast(t(lang, 'linkCopied'))
    } catch (e) {
      // closing the share sheet is not a failure
      if ((e as Error).name !== 'AbortError') window.prompt(t(lang, 'shareFailed'), url)
    }
  }
  return (
    <button type="button" className={className} onClick={share}>
      <Icon name="share" size={18} /> {t(lang, 'shareSeat')}
    </button>
  )
}
