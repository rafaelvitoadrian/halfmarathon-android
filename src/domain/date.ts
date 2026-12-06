const DAY = 86_400_000
const indonesian = 'id-ID'

export const todayISO = () => {
  const date = new Date()
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part, index) => String(part).padStart(index ? 2 : 4, '0')).join('-')
}

export const utc = (date: string) => Date.parse(date + 'T00:00:00Z')
export const addDays = (date: string, amount: number) => new Date(utc(date) + amount * DAY).toISOString().slice(0, 10)
export const daysBetween = (from: string, to: string) => Math.round((utc(to) - utc(from)) / DAY)
export const weekday = (date: string) => new Date(utc(date)).getUTCDay()
export const weekIndex = (start: string, date: string) => Math.floor(daysBetween(start, date) / 7)

export function dateLabel(date: string, format: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) {
  return new Intl.DateTimeFormat(indonesian, { ...format, timeZone: 'UTC' }).format(utc(date))
}

export function clock(seconds: number, hours = false) {
  const safe = Math.max(0, Math.round(seconds))
  const minutes = Math.floor(safe / 60)
  const remainder = String(safe % 60).padStart(2, '0')
  return hours || safe >= 3600
    ? Math.floor(minutes / 60) + ':' + String(minutes % 60).padStart(2, '0') + ':' + remainder
    : minutes + ':' + remainder
}

export function parseClock(value: string) {
  if (!/^\d{1,3}:[0-5]\d(?::[0-5]\d)?$/.test(value.trim())) return NaN
  return value.trim().split(':').reduce((total, item) => total * 60 + Number(item), 0)
}

export const numberLabel = (value: number, digits = 1) => new Intl.NumberFormat(indonesian, { maximumFractionDigits: digits }).format(value)
export const oneDecimal = (value: number) => new Intl.NumberFormat(indonesian, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(value)
export const dayNames = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
