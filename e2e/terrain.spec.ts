import { test, expect } from '@playwright/test'
import { demoData } from '../src/domain/state'
import { displayRuns } from '../src/domain/atlas'

const osm =
  '<osm><node id="1" lat="0" lon="0"/><node id="2" lat="0" lon="0.005"/><way><nd ref="1"/><nd ref="2"/><tag k="highway" v="footway"/><tag k="name" v="Jalan Taman"/></way></osm>'
const gpx =
  '<gpx><trk><trkseg>' +
  Array.from(
    { length: 7 },
    (_, i) => '<trkpt lat="0" lon="' + i / 1000 + '"><ele>' + i * 6 + '</ele></trkpt>',
  ).join('') +
  '</trkseg></trk></gpx>'
test('Impor peta lokal, cari rute GPX, simpan elevasi, dan buka peta offline tanpa permintaan keluar', async ({
  page,
  context,
}) => {
  const remote: string[] = []
  await page.route(/openstreetmap|overpass|osrm/i, (r) => {
    remote.push(r.request().url())
    return r.abort()
  })
  await page.goto('/peta')
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
  await context.setOffline(true)
  await page.getByText(/Peta offline ·/).click()
  const input = page.getByLabel('Impor peta .osm')
  const upload = async (text: string) =>
    input.setInputFiles({ name: 'Taman.osm', mimeType: 'application/xml', buffer: Buffer.from(text) })
  await upload('<!DOCTYPE osm><osm/>')
  await expect(page.getByText(/Peta tidak terbaca/)).toBeVisible()
  await upload(osm)
  await expect(page.getByLabel('Nama area')).toHaveValue('Taman')
  await page.getByRole('button', { name: 'Simpan area' }).click()
  await expect(page.getByText('Peta tersedia offline.')).toBeVisible()
  await page
    .getByLabel('Impor GPX')
    .setInputFiles({ name: 'Pagi.gpx', mimeType: 'application/gpx+xml', buffer: Buffer.from(gpx) })
  await expect(page.getByText('Profil elevasi')).toBeVisible()
  await expect(page.locator('.altitude')).toContainText('36 m')
  await page.getByRole('button', { name: 'Simpan rute' }).click()
  await expect(page.getByText(/Rute tersimpan dan terpilih/)).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: 'Rute saya' }).click()
  await expect(page.locator('.altitude')).toContainText('36 m')
  await expect(page.locator('.map-credit')).toContainText('Offline')
  await page.getByText('Cari rute sesuai jarak').click()
  await page.getByLabel('Target jarak (km)').fill('0,67')
  await expect(page.locator('.suggestion')).toContainText('Pagi')
  await page.getByLabel('Finis dekat titik awal').check()
  await expect(page.locator('.suggestion')).toHaveCount(0)
  await page.getByLabel('Finis dekat titik awal').uncheck()
  await page.getByText('Gunakan rute').click()
  await page.getByRole('button', { name: 'Buka peta offline' }).click()
  await expect(page.locator('.map-credit')).toContainText('Offline')
  expect(remote).toHaveLength(0)
})
test('Overpass hanya menerima kotak area setelah persetujuan dan penghapusan tetap lokal', async ({ page }) => {
  const requested: string[] = []
  await page.route('https://overpass-api.de/**', async (r) => {
    requested.push(decodeURIComponent(r.request().url()))
    await r.fulfill({
      json: {
        elements: [
          {
            type: 'way',
            tags: { highway: 'residential', name: 'Mawar' },
            geometry: [
              { lat: 0, lon: 0 },
              { lat: 0, lon: 0.004 },
            ],
          },
        ],
      },
    })
  })
  await page.goto('/peta')
  await page
    .getByLabel('Impor GPX')
    .setInputFiles({ name: 'Pagi.gpx', mimeType: 'application/gpx+xml', buffer: Buffer.from(gpx) })
  await page.getByRole('button', { name: 'Simpan rute' }).click()
  await page.getByText(/Peta offline ·/).click()
  expect(requested).toHaveLength(0)
  await page.getByRole('button', { name: 'Unduh area awal rute' }).click()
  await page.getByRole('button', { name: 'Simpan area' }).click()
  expect(requested).toHaveLength(1)
  expect(requested[0]).toContain('(-0.01,-0.01,0.01,0.01)')
  expect(requested[0]).not.toContain('Pagi')
  await page.getByRole('button', { name: 'Hapus peta', exact: true }).click()
  await page.getByRole('button', { name: 'Ya, hapus peta' }).click()
  await expect(page.getByText(/Peta dihapus/)).toBeVisible()
  await expect(page.locator('.map-credit')).toContainText('Jejak lokal')
})
test('Perbandingan rute dan waktu terbaik memakai data sesi di titik yang dipilih', async ({ page }) => {
  await page.goto('/aktivitas/demo-11')
  await expect(page.locator('.repeat-run')).toContainText('Waktu sama')
  await page.getByRole('slider').press('End')
  await expect(page.locator('.repeat-run')).toContainText('tertinggal')
  await page.getByText('Waktu terbaik sesi ini').click()
  await expect(page.locator('.fastest')).toContainText('400 m')
  await expect(page.locator('.altitude')).toContainText('Naik')
})

test('Rute GPS riil membuka pembanding waktu di Rekam', async ({ page }) => {
  const seed = demoData()
  seed.runs = displayRuns(seed.runs, true).filter((r) => r.id === 'demo-11')
  seed.demo = false
  await page.addInitScript((s) => localStorage.setItem('tempo-half-marathon-v1', s), JSON.stringify(seed))
  await page.goto('/aktivitas/demo-11')
  await page.getByText('Ikuti rute').click()
  await expect(page.getByText('Lawan waktu sendiri')).toBeVisible()
})

test('Berganti layar dengan peta dan peta frekuensi tidak memicu error sesudah unmount', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/peta')
  await page.getByRole('button', { name: 'Frekuensi' }).click()
  await expect(page.locator('.atlas-canvas .leaflet-overlay-pane svg path')).not.toHaveCount(0)
  await page.locator('.atlas-record').first().click()
  await expect(page.getByRole('slider')).toBeVisible()
  await page.getByRole('link', { name: 'Semua aktivitas' }).click()
  await expect(page.getByLabel('Cari aktivitas')).toBeVisible()
  await page.getByRole('link', { name: 'Peta', exact: true }).click()
  await expect(page.locator('#lintasan')).toHaveCount(0)
  await expect(page.locator('.atlas-canvas')).toBeVisible()
  expect(errors).toEqual([])
})

test('GPS Android menunda pembanding saat posisi keluar dari jalur', async ({ page }) => {
  const seed = demoData()
  seed.demo = false
  seed.runs = [
    {
      ...seed.runs[0],
      track: [
        [0, 0, 0, 0, 1],
        [0, 100, 60, 110, 1],
        [0, 200, 120, 220, 1],
      ],
    },
  ]
  await page.addInitScript((journal) => {
    sessionStorage.setItem('tempo-route', 'demo-0')
    Object.assign(window, {
      androidBridge: {},
      Capacitor: {
        PluginHeaders: Object.entries({
          TempoJournal: ['read', 'save'],
          RunGPS: ['control'],
          SkyGlass: ['show', 'hide', 'systemTheme', 'addListener'],
          App: ['addListener'],
          SystemBars: ['setStyle'],
        }).map(([name, ms]) => ({
          name,
          methods: ms.map((name) => ({ name, rtype: name === 'addListener' ? 'callback' : 'promise' })),
        })),
        nativeCallback: () => 'tempo-test',
        nativePromise: async (plugin: string, method: string) => {
          if (plugin === 'TempoJournal' && method === 'read') return { text: journal }
          if (plugin === 'RunGPS')
            return {
              id: 'gps',
              elapsed: 50000,
              meters: 110,
              signal: true,
              active: true,
              offset: 0,
              started: Date.now() - 50000,
              points: [
                [0, 0, 0, 0, 1],
                [sessionStorage.getItem('off') ? 100 : 0, 100, 50, 110, 1],
              ],
            }
          return { dark: false }
        },
      },
    })
  }, JSON.stringify(seed))
  await page.goto('/#/catat')
  await expect(page.locator('.personal-gap')).toContainText('0:10 lebih cepat')
  await page.evaluate(() => sessionStorage.setItem('off', '1'))
  await expect(page.locator('.next-turn')).toContainText('Di luar rute')
  await expect(page.locator('.personal-gap')).not.toContainText('lebih cepat')
})
