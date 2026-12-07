import assert from 'node:assert/strict'
import test from 'node:test'
import { journalWriter, parseJournal } from '../src/domain/journal'
import { demoData } from '../src/domain/state'

test('cadangan JSON memulihkan profil, seluruh jurnal, tes, dan preferensi', () => {
  const data = demoData()
  data.runs[0].notes = 'Lari pagi bersama Dwi 👟'
  data.theme = 'dark'
  data.reducedWeeks = [9]
  data.skipped = ['2027-01-26-run']
  const recovered = parseJournal('\uFEFF' + JSON.stringify(data, null, 2))
  assert.deepEqual(recovered, data)
})

test('berkas rusak, URL, dan versi yang belum didukung gagal divalidasi', () => {
  assert.throws(() => parseJournal('{"version":1,'))
  assert.throws(() => parseJournal('"https://example.org"'))
  assert.throws(() => parseJournal(JSON.stringify({ ...demoData(), version: 9 })))
})

test('penulis jurnal mempertahankan urutan, bahkan setelah penyimpanan gagal', async () => {
  const queue: string[] = []
  let release = () => {}
  const blocked = new Promise<void>(resolve => { release = resolve })
  const save = journalWriter(async text => {
    const name = parseJournal(text).profile.name
    queue.push(name)
    if (name === 'Awal') await blocked
    if (name === 'Gagal') throw new Error('disk penuh')
  })
  const data = demoData()
  const saveAs = (name: string) => save({ ...data, profile: { ...data.profile, name } })
  const first = saveAs('Awal')
  const rejected = assert.rejects(saveAs('Gagal'), /disk penuh/)
  const last = saveAs('Terakhir')
  await Promise.resolve()
  assert.deepEqual(queue, ['Awal'])
  release()
  await Promise.all([first, rejected, last])
  assert.deepEqual(queue, ['Awal', 'Gagal', 'Terakhir'])
})
