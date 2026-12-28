import { demoData } from '../src/domain/state'
import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'

test('Peta pribadi dan GPX bekerja tanpa menghubungi penyedia peta sampai diaktifkan', async ({ page }) => {
  const requests: string[] = []
  await page.route(/openstreetmap|osrm/i, (route) => {
    requests.push(route.request().url())
    return route.abort()
  })
  await page.goto('/peta')
  await page.getByRole('button', { name: 'Frekuensi' }).click()
  await expect(page.locator('.heat-note')).toBeVisible()
  await page.getByLabel('Periode peta').selectOption('7')
  await expect(page.getByText('2 lari GPS')).toBeVisible()
  const upload = (content: string) =>
    page
      .getByLabel('Impor GPX')
      .setInputFiles({ name: 'Pagi.gpx', mimeType: 'application/gpx+xml', buffer: Buffer.from(content) })
  await upload('<!DOCTYPE gpx><gpx/>')
  await expect(page.getByText(/Pilih GPX/)).toBeVisible()
  const points = Array.from({ length: 12 }, (_, i) => '<trkpt lat="0" lon="' + i / 1000 + '"/>')
  await upload(
    '<gpx><trk><trkseg>' +
      points.slice(0, 6).join('') +
      '</trkseg><trkseg>' +
      points.slice(6).join('') +
      '</trkseg></trk></gpx>',
  )
  await expect(page.getByText(/Jalur terputus/)).toBeVisible()
  await expect(page.getByText(/1,11 km · Periksa/)).toBeVisible()
  await page.getByRole('button', { name: 'Simpan rute' }).click()
  await expect(page.getByText(/Rute tersimpan dan terpilih/)).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: 'Rute saya' }).click()
  await page.getByText('Ekspor GPX').click()
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Simpan GPX' }).click()
  const xml = await readFile(await (await downloading).path(), 'utf8')
  expect(xml.match(/<trkpt /g)).toHaveLength(8)
  expect(xml).not.toContain('lon="0"')
  expect(xml).not.toContain('lon="0.011"')
  await upload(xml)
  await expect(page.getByText(/Jalur terputus/)).toBeVisible()
  await page.getByRole('button', { name: 'Batal' }).click()
  expect(requests).toEqual([])
  await page.getByRole('button', { name: 'Aktifkan peta jalan' }).click()
  await expect.poll(() => requests.length).toBeGreaterThan(0)
  await expect(page.getByText(/Peta belum termuat/)).toBeVisible()
  await page.getByRole('link', { name: 'Ikuti rute' }).click()
  await expect(page.getByLabel('Ikuti rute tersimpan').locator('option:checked')).toContainText('Pagi')
})

test('Jurnal bisa dicari, ditelusuri per kilometer, dan dibandingkan tanpa navigasi demo', async ({ page }) => {
  await page.goto('/aktivitas')
  await page.getByLabel('Cari aktivitas').fill('Putaran taman')
  await expect(page.locator('.activity-card')).toHaveCount(3)
  await page.locator('.activity-card').first().click()
  await expect(page.getByText(/dibanding sesi tercepat/)).toBeVisible()
  await expect(page.getByText('Ikuti rute')).toHaveCount(0)
  await page.getByRole('button', { name: /Lihat km 2 / }).click()
  const slider = page.getByRole('slider')
  expect(+(await slider.inputValue())).toBeGreaterThan(0)
  await slider.press('End')
  await expect(page.getByText(/Telusuri lintasan · 4,8/)).toBeVisible()
})

test('Android menyimpan GPX lokal, memulihkan dari jurnal, dan menawarkan ekspor privat', async ({ page }) => {
  await page.addInitScript(
    (journal) => {
      Object.assign(window, {
        androidBridge: {},
        Capacitor: {
          PluginHeaders: Object.entries({
            TempoJournal: ['read', 'save', 'prepareExport', 'exportDocument', 'importDocument'],
            SkyGlass: ['show', 'hide', 'systemTheme', 'addListener'],
            App: ['addListener'],
            SystemBars: ['setStyle'],
          }).map(([name, ms]) => ({
            name,
            methods: ms.map((name) => ({ name, rtype: name === 'addListener' ? 'callback' : 'promise' })),
          })),
          nativeCallback: () => 'atlas-test',
          nativePromise: async (plugin: string, method: string, args: Record<string, string>) => {
            if (plugin === 'TempoJournal') {
              switch (method) {
                case 'read':
                  return { text: localStorage.getItem('journal') ?? journal }
                case 'save':
                  localStorage.setItem('journal', args.text)
                  return
                case 'importDocument':
                  return {
                    text:
                      '<gpx><rte>' +
                      [0, 0.003, 0.006, 0.009].map((n) => '<rtept lat="0" lon="' + n + '"/>').join('') +
                      '</rte></gpx>',
                  }
                case 'prepareExport':
                  sessionStorage.setItem('gpx', args.text)
                  return { id: 'test' }
                case 'exportDocument':
                  sessionStorage.setItem('mime', args.mime)
                  return { saved: true }
              }
            }
            return { active: false, dark: false }
          },
        },
      })
    },
    JSON.stringify({ ...demoData(), demo: false, runs: [], tests: [] }),
  )
  await page.goto('/#/peta')
  await expect(page.getByText('Belum ada jejak GPS')).toBeVisible()
  await page.getByRole('button', { name: 'Impor GPX' }).click()
  await page.getByLabel('Nama rute').fill('Pagi pribadi')
  await page.getByRole('button', { name: 'Simpan rute' }).click()
  await expect(page.getByText(/Rute tersimpan dan terpilih/)).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: 'Rute saya' }).click()
  await expect(page.getByLabel('Pilih rute').locator('option:checked')).toHaveText('Pagi pribadi')
  await page.getByText('Ekspor GPX').click()
  await page.getByRole('button', { name: 'Simpan GPX' }).click()
  await expect(page.getByText('GPX tersimpan.')).toBeVisible()
  const [mime, xml] = await page.evaluate(() => [sessionStorage.getItem('mime'), sessionStorage.getItem('gpx')])
  expect(mime).toBe('application/gpx+xml')
  expect(xml).toContain('lon="0.003"')
  expect(xml).not.toContain('lon="0"')
  expect(xml).not.toContain('Pagi pribadi')
})

test('Jejak dan analisis tersimpan tetap bisa dibuka setelah perangkat offline', async ({ page, context }) => {
  await page.goto('/')
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
  await context.setOffline(true)
  await page.getByRole('link', { name: 'Peta', exact: true }).click()
  await expect(page.locator('.atlas-canvas')).toBeVisible()
  await expect(page.locator('.atlas-record').first()).toContainText('2027')
  await page.locator('.atlas-record').first().click()
  await expect(page.getByRole('heading', { name: 'Ritme lari' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Ritme lari' })).toBeVisible()
  await expect(page.getByRole('slider')).toBeVisible()
})
