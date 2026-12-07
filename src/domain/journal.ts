import { appSchema, type AppData } from './model'

export const JOURNAL_LIMIT = 48_000_000

export function parseJournal(text: string): AppData {
  if (new TextEncoder().encode(text).length > JOURNAL_LIMIT) throw new Error('Cadangan terlalu besar.')
  return appSchema.parse(JSON.parse(text.replace(/^\uFEFF/, '')))
}

export function journalWriter(write: (text: string) => Promise<void>) {
  let queue = Promise.resolve()
  return (data: AppData) => {
    const snapshot = JSON.stringify(data)
    const pending = queue.then(() => write(snapshot))
    queue = pending.catch(() => {})
    return pending
  }
}
