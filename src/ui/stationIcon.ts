/** One icon per station, shown on the map pins and the "today" card in place of a number. */
const ICONS: Record<string, string> = {
  'graduation-status': 'task',
  'gown-schedule': 'calendar',
  'gown-pickup': 'bag',
  invitations: 'mail',
  rehearsal: 'flag',
  parking: 'car',
  buses: 'bus',
  gate: 'gate',
  seating: 'seat',
  certificate: 'cap',
  after: 'exit',
}

export const stationIcon = (id: string) => ICONS[id] ?? 'pin'
