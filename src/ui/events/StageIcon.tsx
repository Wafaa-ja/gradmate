/**
 * Line-art icon for each graduation stage (one per station id). Drawn on a 48-unit grid with a
 * thin stroke so it reads as a faint watermark inside a calendar cell, the way the KFUPM academic
 * calendar marks its weeks with outlined emblems.
 */
const STAGE: Record<string, string[]> = {
  // graduation status: a checked list on a clipboard
  'graduation-status': ['M15 9h18a3 3 0 013 3v28a3 3 0 01-3 3H15a3 3 0 01-3-3V12a3 3 0 013-3z', 'M19 6h10v6H19z', 'M18 22l3 3 5-6', 'M29 23h3', 'M18 33l3 3 5-6', 'M29 34h3'],
  // gown schedule: calendar page with a clock
  'gown-schedule': ['M8 12h28v26H8z', 'M8 19h28', 'M15 8v7', 'M29 8v7', 'M33 30a7 7 0 1014 0 7 7 0 00-14 0z', 'M40 27v3.5l2.5 1.5'],
  // gown pickup: a gown on a hanger
  'gown-pickup': ['M24 5a3 3 0 013 3c0 1.6-1.4 2.4-3 3.5L8 20h32L24 11.5', 'M14 20l-4 23h28l-4-23', 'M20 20l4 8 4-8', 'M24 28v15'],
  // invitations: an envelope with a card
  invitations: ['M7 20l17 12 17-12', 'M7 20v20h34V20', 'M7 20l17-12 17 12', 'M14 16V9h20v7', 'M19 13h10'],
  // rehearsal: a lectern with a microphone
  rehearsal: ['M13 22h22l-3 20H16z', 'M10 22h28', 'M24 22V13', 'M21 9a3 3 0 106 0 3 3 0 00-6 0z', 'M19 30h10'],
  // parking: a "P" road sign
  parking: ['M10 6h28a2 2 0 012 2v24a2 2 0 01-2 2H10a2 2 0 01-2-2V8a2 2 0 012-2z', 'M19 28V12h6a5 5 0 010 10h-6', 'M24 34v10', 'M18 44h12'],
  // buses: a bus front
  buses: ['M11 8h26a3 3 0 013 3v25H8V11a3 3 0 013-3z', 'M8 24h32', 'M8 15h32', 'M14 30h3', 'M31 30h3', 'M12 36v5h5v-5', 'M31 36v5h5v-5'],
  // gate: a stadium arch
  gate: ['M6 42h36', 'M9 42V20', 'M39 42V20', 'M6 20h36', 'M9 20c0-8 7-13 15-13s15 5 15 13', 'M17 42V30a7 7 0 0114 0v12'],
  // seating: rows of chairs
  seating: ['M10 18v10h10', 'M10 28l-1 8', 'M20 28l1 8', 'M13 28v-7h7v7', 'M28 18v10h10', 'M28 28l-1 8', 'M38 28l1 8', 'M31 28v-7h7v7', 'M6 42h36'],
  // certificate: a rolled diploma with a ribbon
  certificate: ['M8 14h26a4 4 0 010 8H8a4 4 0 010-8z', 'M8 22v12h22', 'M34 22v4', 'M30 34a5 5 0 1010 0 5 5 0 00-10 0z', 'M32 38l-2 7 5-2 5 2-2-7', 'M14 28h10'],
  // the ceremony: the stadium bowl around the field
  ceremony: ['M4 24c0-7 9-12 20-12s20 5 20 12-9 12-20 12S4 31 4 24z', 'M12 24c0-3.5 5.4-6 12-6s12 2.5 12 6-5.4 6-12 6-12-2.5-12-6z', 'M24 18v12', 'M8 17l-2-4M40 17l2-4M24 12V7'],
  // after the ceremony: a mortarboard tossed in the air
  after: ['M4 18l20-9 20 9-20 9z', 'M12 22v9c7 4 17 4 24 0v-9', 'M44 18v10', 'M10 6l1 3M38 4l-1 3M24 2v3'],
}

export function StageIcon({ id, size = 40, className }: { id: string; size?: number; className?: string }) {
  const paths = STAGE[id] ?? STAGE.certificate
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {paths.map((d, i) => (
        <path key={i} d={d} />
      ))}
    </svg>
  )
}
