import { useState } from 'react'
import { dateLabel } from '../domain/date'
import { kindInfo, type AppData, type Session, type Week } from '../domain/model'
import { checkedManually, isDone, runFor, runsFor, weekDone } from '../domain/state'
import { Modal } from './ui'

export type OnCheck = (week: Week, sessions: Session[], checked: boolean) => Promise<boolean>
type Props = { week: Week; today: string; data: AppData; onCheck: OnCheck }

export function SessionCheck({ session, data, today, week, onCheck }: Props & { session: Session }) {
  if (session.kind === 'race' || session.date > today || runFor(data, session)) return null
  const checked = checkedManually(data, session.id)
  const label = kindInfo[session.kind] + ', ' + dateLabel(session.date)
  return <label className="session-check">
    <input type="checkbox" checked={checked} aria-label={'Selesai, ' + label}
      onChange={event => void onCheck(week, [session], event.target.checked)} />
    {checked ? 'Sudah dilakukan' : 'Tandai selesai'}
  </label>
}

export function WeekCheck({ data, today, week, onCheck }: Props) {
  const [confirm, setConfirm] = useState(false)
  const required = runsFor(week)
  const eligible = required.filter(s => s.kind !== 'race' && s.date <= today && !runFor(data, s))
  const remaining = eligible.filter(s => !isDone(data, s))
  const undo = !remaining.length
  const targets = undo ? eligible : remaining
  const complete = weekDone(data, week)
  const partial = required.some(s => s.date > today || (s.kind === 'race' && !isDone(data, s)))
  const title = undo ? 'Batalkan centang minggu ini?' : 'Sudah melakukan semua lari ini?'
  if (!targets.length && !complete) return null
  return <div className="week-check">
    {complete && <strong role="status">Semua sesi wajib selesai</strong>}
    {targets.length > 0 && <button type="button" className="button secondary small" onClick={() => setConfirm(true)}>
      {undo ? 'Batalkan centang mingguan' : partial ? 'Centang sampai hari ini' : 'Centang minggu ini'}
    </button>}
    {confirm && targets.length > 0 && <Modal title={title} close={() => setConfirm(false)}>
      <p>Minggu {week.index + 1} · {dateLabel(week.start)} – {dateLabel(week.end)}</p>
      <ul className="check-list">{targets.map(s => <li key={s.id}>
        {dateLabel(s.date)} · {kindInfo[s.kind]}{data.skipped.includes(s.id) && ' (sebelumnya dilewati)'}
      </li>)}</ul>
      <p>{undo ? 'Hanya centang tanpa catatan yang dibatalkan. Riwayat lari tetap tersimpan.' :
        'Centang hanya mengubah status kehadiran. Catat jarak dan waktu secara terpisah. Latihan kekuatan opsional dicentang per hari.'}</p>
      <div className="form-actions">
        <button type="button" className="button primary" onClick={() => {
          setConfirm(false)
          void onCheck(week, targets, !undo)
        }}>{undo ? 'Hapus centang' : 'Ya, sudah dilakukan'}</button>
        <button type="button" className="button secondary" onClick={() => setConfirm(false)}>Kembali</button>
      </div>
    </Modal>}
  </div>
}
