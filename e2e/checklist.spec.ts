import { expect, test } from '@playwright/test'

test('centang harian, centang mingguan dan pembatalan tetap konsisten saat dibuka ulang', async ({ page }) => {
  const key = 'tempo-half-marathon-v1'
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page.getByRole('link', { name: /Latihan hari ini/ }).click()
  const hero = page.locator('.hero .session-check input')
  await expect(hero).toBeVisible()
  const before = await page.evaluate(k => JSON.parse(localStorage.getItem(k)!), key)
  await hero.check()
  await expect(page.locator('.week-strip button.current-day')).toHaveAttribute('aria-pressed', 'true')
  await page.reload()
  await expect(hero).toBeChecked()
  await page.locator('.week-strip button.current-day').click()
  await expect(hero).not.toBeChecked()

  await page.evaluate(k => {
    const data = JSON.parse(localStorage.getItem(k)!)
    data.runs = data.runs.slice(0, 1)
    data.tests = []
    localStorage.setItem(k, JSON.stringify(data))
  }, key)
  await page.goto('/program')
  await page.locator('.week-toggle').first().click()
  const first = page.locator('.program-week').first()
  const optional = first.getByRole('checkbox', { name: /Latihan kekuatan/ }).first()
  await optional.check()
  await first.getByText('Centang minggu ini').click()
  await page.getByRole('button', { name: 'Ya, sudah dilakukan' }).click()
  await page.getByRole('button', { name: 'Lanjutkan' }).click()
  await expect(first.getByText('3/3 sesi')).toBeVisible()
  await page.reload()
  await page.locator('.week-toggle').first().click()
  await expect(first.getByText('Semua sesi wajib selesai')).toBeVisible()
  await first.getByText('Batalkan centang mingguan').click()
  await page.getByRole('button', { name: 'Hapus centang' }).click()
  await expect(first.getByText('1/3 sesi')).toBeVisible()
  await expect(optional).toBeChecked()
  const after = await page.evaluate(k => JSON.parse(localStorage.getItem(k)!), key)
  expect(after.runs).toEqual(before.runs.slice(0, 1))
  expect(after.checkedSessions).toHaveLength(1)
  await page.locator('.week-toggle').last().click()
  await expect(page.locator('.program-week').last().locator('.accordion')).toBeVisible()
  await expect(page.locator('.week-list input[type=checkbox]')).toHaveCount(0)
})

test('Android mengembalikan checklist setelah gagal tulis dan melindungi jurnal yang tidak terbaca', async ({ page }) => {
  await page.addInitScript(() => {
    Object.assign(window, {
      androidBridge: {},
      Capacitor: {
        PluginHeaders: Object.entries({
          TempoJournal: ['read', 'save'], SystemBars: ['setStyle'], SkyGlass: ['show', 'hide', 'systemTheme', 'addListener'], App: ['addListener'],
        }).map(([name, methods]) => ({ name, methods: methods.map(name => ({ name, rtype: name === 'addListener' ? 'callback' : 'promise' })) })),
        nativePromise: async (plugin: string, method: string, args: { text: string }) => {
          if (plugin === 'TempoJournal' && method === 'read') return { text: localStorage.getItem('journal') ?? undefined }
          if (plugin === 'TempoJournal' && method === 'save') {
            if (localStorage.getItem('fail')) throw Error('Disk penuh')
            localStorage.setItem('journal', args.text)
          }
          return { active: false, dark: false }
        },
        nativeCallback: () => 'test',
      },
    })
  })
  await page.goto('/#/program')
  const checkbox = page.locator('.program-current .session-check input').first()
  await expect(checkbox).toBeVisible()
  await page.evaluate(() => localStorage.setItem('fail', 'true'))
  await checkbox.click()
  await expect(page.locator('.storage-warning')).toBeVisible()
  await expect(checkbox).not.toBeChecked()
  await page.evaluate(() => localStorage.removeItem('fail'))
  await checkbox.check()
  await expect(page.locator('.storage-warning')).toHaveCount(0)
  await page.reload()
  await expect(checkbox).toBeChecked()
  await page.evaluate(() => localStorage.setItem('journal', 'rusak'))
  await page.reload()
  await expect(page.locator('.storage-warning')).toContainText('dikunci')
  await page.locator('.theme-button').click()
  await expect(page.locator('.storage-warning')).toContainText('dikunci')
  expect(await page.evaluate(() => localStorage.getItem('journal'))).toBe('rusak')
})
