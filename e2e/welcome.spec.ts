import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test('sambutan mengikuti sistem, tetap terbaca dan membuka program', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'light' })
  await page.goto('/selamat-datang')
  await page.evaluate(() => {
    document.documentElement.dataset.platform = 'android'
    document.documentElement.style.cssText = '--safe-area-inset-top:28px;--safe-area-inset-bottom:20px'
  })
  const welcome = page.locator('.welcome')
  await expect(welcome).toBeVisible()
  for (const theme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: theme })
    await expect(welcome).toHaveAttribute('data-sky', theme === 'dark' ? 'night' : 'day')
    await expect(page.locator('.trainer')).toHaveCSS('animation-name', 'none')
    await page.evaluate(() => document.fonts.ready)
    for (const [width, height] of [[320, 640], [892, 412], [412, 892]]) {
      await page.setViewportSize({ width, height })
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
      for (const link of await welcome.getByRole('link').all()) {
        expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(48)
      }
    }
    await expect(welcome.getByRole('link').last()).toBeInViewport({ ratio: 1 })
    await page.screenshot({ path: info.outputPath('sambutan-' + theme + '.png') })
    const result = await new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze()
    expect(result.violations).toEqual([])
  }
  await page.getByRole('link', { name: 'Buat program latihan' }).click()
  await expect(page.getByLabel('Nama', { exact: true })).toBeVisible()
})

test('instalasi Android baru dapat membuka demo, jurnal yang ada langsung ke beranda', async ({ page }) => {
  await page.addInitScript(() => {
    Object.assign(window, {
      androidBridge: {},
      Capacitor: {
        PluginHeaders: Object.entries({
          TempoJournal: ['read', 'save'], SystemBars: ['setStyle'], SkyGlass: ['show', 'hide', 'systemTheme', 'addListener'], App: ['addListener'],
        }).map(([name, methods]) => ({ name, methods: methods.map(name => ({ name, rtype: name === 'addListener' ? 'callback' : 'promise' })) })),
        nativePromise: async (plugin: string, method: string, args: { text: string }) => {
          if (plugin === 'SkyGlass' && method === 'systemTheme') return { dark: true }
          if (plugin === 'TempoJournal' && method === 'read') {
            const text = localStorage.getItem('test-journal')
            return text ? { text } : undefined
          }
          if (plugin === 'TempoJournal' && method === 'save') localStorage.setItem('test-journal', args.text)
          return { active: false }
        },
        nativeCallback: (plugin: string, _method: string, _args: unknown, callback: (value: { dark: boolean }) => void) => {
          if (plugin === 'SkyGlass') window.addEventListener('test-day', () => callback({ dark: false }))
          return 'test'
        },
      },
    })
  })
  await page.goto('/')
  await expect(page.locator('.welcome')).toHaveAttribute('data-glass', 'false')
  await expect(page.locator('.welcome')).toHaveAttribute('data-sky', 'night')
  await page.evaluate(() => window.dispatchEvent(new Event('test-day')))
  await expect(page.locator('.welcome')).toHaveAttribute('data-sky', 'day')
  const original = await page.evaluate(() => localStorage.getItem('test-journal'))
  expect(original).toBeTruthy()
  await page.getByRole('link', { name: 'Lihat contoh program' }).click()
  await expect(page.locator('.social-feed')).toBeVisible()
  await page.reload()
  await expect(page.locator('.social-feed')).toBeVisible()
  await expect(page.locator('.welcome')).toHaveCount(0)
  expect(await page.evaluate(() => localStorage.getItem('test-journal'))).toBe(original)
})
