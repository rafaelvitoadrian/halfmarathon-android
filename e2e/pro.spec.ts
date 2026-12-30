import { test, expect } from '@playwright/test'
import { demoData, STORAGE_KEY } from '../src/domain/state'
import type { Point } from '../src/domain/model'

const journal = demoData()
const track = Array.from(
  { length: 300 },
  (_, i): Point => [-620000, 10681000 + 9 * i, i * 6, 10 * i, 1, Math.round(40 + 10 * Math.sin(i / 50))],
)
journal.runs[0] = {
  ...journal.runs[0],
  km: 2.99,
  track,
  time: '07:00',
  seconds: 1794,
  segment: { name: 'Taman', from: 0, to: 130 },
}
test('Peta menghasilkan rute dua arah, pemutaran GPS dan zona pribadi bertahan', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(
    ([key, value]) => localStorage.setItem(key, value),
    [STORAGE_KEY, JSON.stringify(journal)],
  )
  await page.goto('/peta')
  await page.getByText('Buat rute pulang-pergi', { exact: true }).click()
  await page.getByRole('button', { name: 'Susun rute' }).click()
  await page.getByRole('button', { name: 'Simpan hasil rute' }).click()
  await expect(page.getByText(/Rute tersimpan dan terpilih/)).toBeVisible()
  await page.goto('/aktivitas/demo-0')
  await page.getByRole('button', { name: 'Putar ulang rute' }).click()
  await expect.poll(() => page.getByLabel(/Telusuri lintasan/).inputValue()).not.toBe('0')
  await page.getByText('Jeda tayangan').click()
  await page.getByText('Profil rute 3D').click()
  await page.getByLabel('Putar sudut pandang').fill('120')
  await page.getByText('Zona pribadi', { exact: true }).click()
  await page.getByText('Lindungi 500 m').click()
  await page.reload()
  await page.getByText('Ekspor GPX', { exact: true }).click()
  await expect(page.getByText(/Zona pribadi 500 m/)).toBeVisible()
  await page.getByText('Bagikan kartu lari').click()
  const download = page.waitForEvent('download')
  await page.getByText('Unduh gambar').click()
  expect((await download).suggestedFilename()).toContain('.png')
})
test('Peringkat segmen menampilkan QR dan menolak kode salah', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(
    ([key, value]) => localStorage.setItem(key, value),
    [STORAGE_KEY, JSON.stringify(journal)],
  )
  await page.goto('/progres')
  await page.getByText('Segmen & peringkat pribadi').click()
  await page.getByText('Tukar waktu segmen').click()
  await page.getByText('Tampilkan kode QR').click()
  await expect(page.getByAltText('Kode QR hasil')).toHaveAttribute('src', /^data:image/)
  const input = page.getByLabel('Kode segmen teman')
  await input.fill('abc')
  await page.getByRole('button', { name: 'Simpan waktu teman' }).click()
  await expect(page.getByText('Kode atau segmen tidak cocok.')).toBeVisible()
  await input.fill(await page.getByLabel('Kode segmen saya').inputValue())
  await page.getByRole('button', { name: 'Simpan waktu teman' }).click()
  await expect(page.getByText('Waktu tersimpan.')).toBeVisible()
  await page.getByLabel(/Detak maksimum pribadi/).fill('190')
  await page.getByRole('button', { name: 'Simpan zona detak' }).click()
  await expect(page.getByText('Data tersimpan di jurnal.')).toBeVisible()
})
test('Health Connect dan Wear OS simulasi memerlukan perintah eksplisit dan menyimpan sampel', async ({
  page,
}) => {
  await page.addInitScript(
    (initial) => {
      let active = false,
        recorded = false
      const callbacks: Record<string, (event: any) => void> = {}
      Object.assign(window, {
        androidBridge: {},
        callbacks,
        Capacitor: {
          PluginHeaders: Object.entries({
            TempoHealth: ['metrics'],
            TempoDevices: ['watch', 'bluetooth', 'addListener', 'removeListener'],
            TempoJournal: ['read', 'save'],
            RunGPS: ['control'],
            SystemBars: ['setStyle'],
            SkyGlass: ['systemTheme', 'show', 'hide', 'addListener'],
            App: ['addListener'],
          }).map(([name, ms]) => ({
            name,
            methods: ms.map((name) => ({ name, rtype: name === 'addListener' ? 'callback' : 'promise' })),
          })),
          nativeCallback: (_: string, _m: string, args: any, cb: any) => {
            callbacks[args.eventName] = cb
            return 'mock'
          },
          nativePromise: async (p: string, m: string, args: any) => {
            if (p === 'TempoJournal' && m === 'read')
              return { text: localStorage.getItem('journal') || JSON.stringify(initial) }
            if (p === 'TempoJournal' && m === 'save') localStorage.setItem('journal', args.text)
            if (p === 'TempoHealth') {
              if (args.action === 'write') {
                localStorage.setItem('sent', JSON.stringify(args))
                return { state: 'ready' }
              }
              if (args.action === 'rest')
                return {
                  state: 'ready',
                  days: [{ date: new Date().toLocaleDateString('sv-SE'), rest: 62, sleep: 410, hrv: 39 }],
                }
              return {
                state: 'ready',
                pulse: [
                  [0, 131],
                  [5, 140],
                ],
                cadence: 164,
                climb: 45,
              }
            }
            if (p === 'TempoDevices')
              return { enabled: args.enabled === true, devices: [{ name: 'Sabuk', address: '00:11' }] }
            if (p === 'RunGPS') {
              if (args.action === 'start' || args.action === 'resume') active = recorded = true
              if (args.action === 'pause') active = false
              return {
                id: recorded ? 'abc' : '',
                active,
                elapsed: 500000,
                meters: 1000,
                signal: true,
                started: Date.now() - 510000,
                points: recorded ? initial.runs[0].track?.slice(0, 101) : [],
                bpm: 124,
                accuracy: 8,
                pulse: [[5, 124]],
              }
            }
            return { active: false, dark: false }
          },
        },
      })
    },
    { ...journal, demo: false, runs: [{ ...journal.runs[0], date: '2024-06-02' }], tests: [] },
  )
  await page.goto('/#/aktivitas/demo-0')
  await page.getByText('Health Connect', { exact: true }).click()
  await page.getByText('Ambil data sensor').click()
  await expect(page.getByText('164 langkah/menit')).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('sent'))).toBeNull()
  await page.getByText('Salin sesi ke Health Connect').click()
  await page.getByText('Kirim waktu dan jarak').click()
  await expect(page.getByText('Waktu dan jarak dikirim ke Health Connect.')).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('sent'))).not.toContain('track')
  await page.goto('/#/latihan')
  await page.getByText('Pemulihan dari Health Connect').click()
  await page.getByText('Perbarui pemulihan').click()
  await expect(page.getByText(/HRV 39 ms/)).toBeVisible()
  await page.goto('/#/catat')
  await page.getByText(/Galaxy Watch & sensor/).click()
  await page.getByLabel('Kontrol Wear OS').check()
  await page.getByText('Pilih sensor Bluetooth').click()
  await expect(page.getByText(/Sabuk ·/)).toBeVisible()
  await page.evaluate(() => (window as any).callbacks.watchAction({ action: 'start' }))
  await page.getByRole('button', { name: 'Sensor', exact: true }).click()
  await expect(page.locator('.live-stats').getByText('124')).toBeVisible()
  await page.getByRole('button', { name: 'Kunci layar sentuh' }).click()
  await page.getByRole('button', { name: 'Buka kunci layar' }).click()
  await page.getByRole('button', { name: 'Lomba', exact: true }).click()
  await expect(page.getByText(/Sisa batas waktu/)).toBeVisible()
  await page.getByLabel('Penanda resmi (km)').fill('1.1')
  await page.getByText('Sesuaikan jarak lomba').click()
  await expect(page.getByText('Hapus koreksi')).toBeVisible()
  await page.getByText('Kembali ke titik awal', { exact: true }).click()
  await expect(page.getByText('Akhiri panduan kembali')).toBeVisible()
  await page.evaluate(() => (window as any).callbacks.watchAction({ action: 'finish' }))
  await expect(page.getByLabel('Nama rute', { exact: true })).toBeVisible()
})
test('Peta frekuensi offline membaca lebih dari seratus sesi', async ({ page, context }) => {
  const rows = Array.from({ length: 110 }, (_, i) => ({
    ...journal.runs[0],
    sessionId: undefined,
    id: 'heat' + i,
    track: track.slice(0, 150),
    segment: undefined,
  }))
  await page.goto('/')
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
  await page.evaluate(
    ([key, value]) => localStorage.setItem(key, value),
    [STORAGE_KEY, JSON.stringify({ ...journal, runs: rows, tests: [] })],
  )
  await context.setOffline(true)
  await page.goto('/peta')
  await page.getByLabel('Periode peta').selectOption('0')
  await page.getByRole('button', { name: 'Frekuensi' }).click()
  await expect(page.getByText(/Paling sering dilewati 110 kali/)).toBeVisible()
})
