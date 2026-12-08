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
  calendar: 'M4 7a2 2 0 012-2h12a2 2 0 012 2v12a2 2 0 01-2 2H6a2 2 0 01-2-2V7zM4 10h16M8 3v4M16 3v4',
  map: 'M9 4L3 6.5v13L9 17l6 3 6-2.5v-13L15 7 9 4zM9 4v13M15 7v13',
  bell: 'M6 16V11a6 6 0 0112 0v5l1.5 2h-15L6 16zM10 20a2 2 0 004 0',
  task: 'M9 6h11M9 12h11M9 18h11M3.5 6l1.2 1.2L7 5M3.5 12l1.2 1.2L7 11M3.5 18l1.2 1.2L7 17',
  star: 'M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9L12 3.5z',
  globe: 'M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9s1-6.5 3.5-9z',
  fire: 'M12 21c-3.9 0-6.5-2.6-6.5-6 0-3.6 3-5.6 3.8-9 2.5 1.6 3.4 3.8 3.2 6 1-.6 1.7-1.6 2-2.8 1.8 1.6 3 3.6 3 5.8 0 3.4-2.6 6-5.5 6z',
  chevDown: 'M6 9l6 6 6-6',
  mail: 'M3 6h18v12H3zM3 7l9 7 9-7',
  bus: 'M6 17V6a2 2 0 012-2h8a2 2 0 012 2v11M6 17h12M6 11h12M8 20v-3M16 20v-3M8.5 14h.01M15.5 14h.01',
  car: 'M4 16v-4l2-5h12l2 5v4M4 16h16M6.5 19v-3M17.5 19v-3M7.5 13h.01M16.5 13h.01M4 12h16',
  home: 'M4 11l8-7 8 7M6 9.5V20h12V9.5M10 20v-5h4v5',
  gate: 'M3 21V11a9 9 0 0118 0v10M7.5 21v-9a4.5 4.5 0 019 0v9M3 21h18',
  group: 'M9 11a3 3 0 100-6 3 3 0 000 6zM17 11a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM3 20a6 6 0 0112 0M15 14.5a5 5 0 016 5.5',
  flag: 'M5 21V4M5 4h11l-2 4 2 4H5',
  exit: 'M14 4h5v16h-5M10 8l-4 4 4 4M6 12h10',
  heart: 'M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z',
  play: 'M7 5l12 7-12 7V5z',
  pause: 'M8 5v14M16 5v14',
  restroom: 'M7 3.5h.01M5 21v-5H4l1-8h4l1 8H9v5M17 3.5h.01M15.5 21v-4H14l2-9h2l2 9h-1.5v4M12 3v18',
  prayer: 'M12 2v3.5M12 5.5c-4 2-6 4-6 7.5h12c0-3.5-2-5.5-6-7.5zM6 13v8M18 13v8M4 21h16M10 21v-3a2 2 0 014 0v3',
  share: 'M18 8a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM6 14.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM18 21a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM8.2 10.9l7.6-4.3M8.2 13.1l7.6 4.3',
}

export function Icon({ name, size = 20 }: { name: keyof typeof P | string; size?: number }) {
  return (
    <svg className={`icon icon--${name}`} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={P[name] ?? ''} />
    </svg>
  )
}
