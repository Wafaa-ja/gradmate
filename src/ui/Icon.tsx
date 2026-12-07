/** Small inline SVG icon set (stroke icons, inherit currentColor). No emoji as UI icons. */
const P: Record<string, string> = {
  menu: 'M4 7h16M4 12h16M4 17h16',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  close: 'M6 6l12 12M18 6L6 18',
  target: 'M12 3v3M12 18v3M3 12h3M18 12h3M12 8a4 4 0 100 8 4 4 0 000-8z',
  stop: 'M7 7h10v10H7z',
  locker: 'M6 3h12v18H6zM12 3v18M9 7h1.5M9 9h1.5M13.5 7H15M13.5 9H15M10.5 13v2M13.5 13v2',
  skip: 'M5 6l8 6-8 6V6zM13 6l6 6-6 6M19 6v12',
  walk: 'M13 4a1.6 1.6 0 110 3.2A1.6 1.6 0 0113 4zM10 21l2-6 2.5 2.5V21M9 11l3-3 3 3 2.5 1M12 8l-1.5 6',
  info: 'M12 8h.01M11 12h1v5h1M12 3a9 9 0 100 18 9 9 0 000-18z',
  list: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
  cap: 'M2 9l10-5 10 5-10 5L2 9zM6 11v5c3 2 9 2 12 0v-5M22 9v6',
  check: 'M5 12.5l4.5 4.5L19 7',
  send: 'M21 3L10 14M21 3l-7 18-4-7-7-4 18-7z',
  pin: 'M12 21s7-6.2 7-12a7 7 0 10-14 0c0 5.8 7 12 7 12zM12 7a2 2 0 100 4 2 2 0 000-4z',
  clock: 'M12 7v5l3 2M12 3a9 9 0 100 18 9 9 0 000-18z',
  bag: 'M5 8h14l-1 12H6L5 8zM9 8V6a3 3 0 016 0v2',
  arrowNext: 'M9 6l6 6-6 6',
  arrowPrev: 'M15 6l-6 6 6 6',
  link: 'M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1',
  alert: 'M12 9v4M12 17h.01M10.3 3.9L2 18a2 2 0 001.7 3h16.6a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z',
  seat: 'M6 4v9h12M6 13l-1 7M18 13l1 7M9 13V8h7v5',
  user: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0',
}

export function Icon({ name, size = 20 }: { name: keyof typeof P | string; size?: number }) {
  return (
    <svg className={`icon icon--${name}`} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={P[name] ?? ''} />
    </svg>
  )
}
