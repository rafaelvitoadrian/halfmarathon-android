import { addDays } from './date'
import { kindInfo, type AppData, type Week } from './model'

const escapeText = (value: string) => value.replaceAll('\\', '\\\\').replaceAll('\n', '\\n').replaceAll(',', '\\,').replaceAll(';', '\\;')
const compact = (date: string) => date.replaceAll('-', '')

function fold(line: string) {
  const encoder = new TextEncoder()
  let result = ''
  let bytes = 0
  for (const character of line) {
    const size = encoder.encode(character).length
    if (bytes + size > 75) {
      result += '\r\n '
      bytes = 1
    }
    result += character
    bytes += size
  }
  return result
}

export function calendar(data: AppData, weeks: Week[]) {
  const timestamp = new Date().toISOString().replace(/[-:]|\.\d{3}/g, '')
  const events = weeks.flatMap(week => week.sessions.map(session => [
    'BEGIN:VEVENT', 'UID:' + session.id + '-' + data.profile.start + '@tempo.local',
    'DTSTAMP:' + timestamp, 'DTSTART;VALUE=DATE:' + compact(session.date),
    'DTEND;VALUE=DATE:' + compact(addDays(session.date, 1)),
    'SUMMARY:' + escapeText(kindInfo[session.kind] + (session.km ? ' · ' + session.km.toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' km' : ' · opsional')),
    'DESCRIPTION:' + escapeText(session.detail + '\n' + session.ratio), 'END:VEVENT',
  ]))
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Tempo//Program Half Marathon//ID', 'CALSCALE:GREGORIAN',
    ...events.flat(), 'END:VCALENDAR', ''].map(fold).join('\r\n')
}
