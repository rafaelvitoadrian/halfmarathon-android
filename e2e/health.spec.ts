import { test, expect } from '@playwright/test'
import { demoData } from '../src/domain/state'

test('Health Connect menunggu persetujuan, menyimpan sekali dan menghapus salinan lokal', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.addInitScript(
    (journal) => {
      let tries = 0
      const entry = {
        id: 'a1',
        date: '2025-01-01',
        source: 'com.sec.android.app.shealth',
        seconds: 2700,
        meters: 5000,
        time: '07:00',
      }
      Object.assign(window, {
        androidBridge: {},
        Capacitor: {
          PluginHeaders: Object.entries({
            TempoHealth: ['read', 'settings'],
            RunGPS: ['control'],
            TempoJournal: ['read', 'save'],
            SystemBars: ['setStyle'],
            SkyGlass: ['show', 'hide', 'systemTheme', 'addListener'],
            App: ['addListener'],
          }).map(([name, ms]) => ({
            name,
            methods: ms.map((name) => ({ name, rtype: name === 'addListener' ? 'callback' : 'promise' })),
          })),
          nativeCallback: () => 'test',
          nativePromise: async (plugin: string, method: string, args: { text: string }) => {
            if (plugin === 'TempoJournal' && method === 'read')
              return { text: localStorage.getItem('journal') ?? journal }
            if (plugin === 'TempoJournal' && method === 'save') localStorage.setItem('journal', args.text)
            if (plugin === 'TempoHealth' && method === 'read')
              return ++tries === 1
                ? { state: 'denied' }
                : {
                    state: 'ready',
                    items: [entry, { ...entry, id: 'a2', source: 'org.test.other', meters: 0 }],
                  }
            return { active: false, dark: false, points: [] }
          },
        },
      })
    },
    JSON.stringify({ ...demoData(), demo: false, runs: [], tests: [] }),
  )
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
  await page.goto('/#/pengaturan')
  await page.getByText('Impor lari', { exact: true }).click()
  await click('Hubungkan Health Connect')
  await expect(page.getByText(/Izinkan akses baca/)).toBeVisible()
  await click('Muat ulang sesi')
  await expect(page.getByText(/Isi jarak manual/)).toBeVisible()
  await page.getByLabel('Hanya Samsung Health').check()
  await expect(page.locator('.health-import article')).toHaveCount(1)
  await click('Tinjau sesi')
  await expect(page.getByLabel('Jarak (km)', { exact: true })).toHaveValue('5')
  await click('Simpan lari')
  await expect(page.locator('.run-review')).toBeVisible()
  await page.reload()
  await click('Hubungkan Health Connect')
  await click('Muat ulang sesi')
  await expect(page.getByRole('button', { name: 'Sudah diimpor' })).toBeDisabled()
  await page.goto('/#/catat?edit=hc-a1')
  await click('Hapus catatan')
  await click('Ya, hapus dari Tempo')
  await expect(page.getByText('Belum ada catatan')).toBeVisible()
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('journal')!).runs.length)).toBe(0)
})
