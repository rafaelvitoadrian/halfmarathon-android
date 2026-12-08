import { expect, test } from '@playwright/test'

test('complete movement library works offline, with preparation and recovery instructions', async ({ page, context }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('/program')
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
  await context.setOffline(true)
  await page.getByRole('button', { name: 'Buka panduan gerakan', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Panduan gerakan 360°' })
  for (const [group, names] of [
    ['Kekuatan (8)', ['Angkat kaki ke samping', 'Keseimbangan satu kaki', 'Hip hinge']],
    ['Sebelum lari (3)', ['Jalan di tempat', 'Ayunan tungkai', 'Mobilisasi pergelangan kaki']],
    ['Setelah lari (2)', ['Peregangan betis', 'Peregangan paha depan']],
  ] as const) {
    await dialog.getByRole('button', { name: group, exact: true }).click()
    for (const name of names) {
      await dialog.getByRole('button', { name, exact: true }).click()
      const model = dialog.locator('model-viewer')
      await model.scrollIntoViewIfNeeded()
      await expect(model).toHaveJSProperty('loaded', true)
      await expect.poll(() => model.evaluate((el: any) => el.currentTime)).toBeGreaterThan(.02)
      await dialog.getByRole('button', { name: 'Jeda animasi' }).click()
      await dialog.getByRole('button', { name: 'Samping', exact: true }).click()
      await dialog.getByLabel('Lihat tahap gerakan').fill('50')
      await model.screenshot({ path: `test-results/${name}.png` })
      await dialog.getByRole('button', { name: 'Putar animasi' }).click()
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(412)
    }
  }
  await expect(dialog.getByText(/Peregangan bersifat opsional/)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).not.toBeVisible()
  expect(errors).toEqual([])
})
