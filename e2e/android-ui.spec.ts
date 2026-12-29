import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test('Android interface audit: main screens, themes, reflow and accessibility', async ({ page }, testInfo) => {
  test.setTimeout(180000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const results: unknown[] = []
  for (const path of ['/', '/latihan', '/peta', '/grup', '/profil', '/aktivitas', '/aktivitas/demo-11', '/program', '/catat', '/progres', '/pengaturan']) {
    await page.goto(path)
    await page.evaluate(() => { document.documentElement.dataset.platform = 'android' })
    for (const theme of ['light', 'dark']) {
      await page.evaluate(theme => { document.documentElement.dataset.theme = theme }, theme)
      const audit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
      results.push({ path, theme, violations: audit.violations.map(v => ({ id: v.id, impact: v.impact, nodes: v.nodes.map(n => ({ target: n.target, summary: n.failureSummary })) })) })
      for (const width of [320, 412, 768]) {
        await page.setViewportSize({ width, height: 892 })
        await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth), { message: `${path} ${theme} ${width}` }).toBe(width)
      }
      await page.setViewportSize({ width: 412, height: 892 })
      await page.screenshot({ path: testInfo.outputPath(`${path.replaceAll('/', '') || 'hari-ini'}-${theme}.png`), fullPage: true })
    }
  }
  await testInfo.attach('android-accessibility-audit', { body: JSON.stringify(results, null, 2), contentType: 'application/json' })
  console.log(JSON.stringify(results))
  expect(results.filter((r: any) => r.violations.length)).toEqual([])
})

test('legacy five-exercise backup still exposes all animated strength choices', async ({ page }) => {
  await page.goto('/program')
  await page.evaluate(() => {
    const key = 'tempo-half-marathon-v1'
    const saved = JSON.parse(localStorage.getItem(key)!)
    saved.training.exercises = ['squat', 'lunge', 'calf-raise', 'glute-bridge', 'plank']
    localStorage.setItem(key, JSON.stringify(saved))
  })
  await page.reload()
  await page.getByRole('button', { name: 'Lihat gerakan', exact: true }).first().click()
  await expect(page.getByRole('button', { name: 'Kekuatan (8)', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Hip hinge', exact: true }).click()
  const model = page.locator('model-viewer')
  await model.scrollIntoViewIfNeeded()
  await expect(model).toHaveJSProperty('loaded', true)
  await expect(model).toHaveJSProperty('paused', false)
  await expect(page.getByText('Pilihan tambahan. Aktifkan di Pengaturan untuk memasukkannya ke sesi.')).toBeVisible()
  await page.getByRole('button', { name: 'Jeda animasi' }).click()
  await page.getByRole('button', { name: 'Setelah lari (2)' }).click()
  await expect(page.locator('model-viewer')).toHaveJSProperty('loaded', true)
  await page.locator('model-viewer').scrollIntoViewIfNeeded()
  await expect(page.locator('model-viewer')).toHaveJSProperty('paused', false)
})
