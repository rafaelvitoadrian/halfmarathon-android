import { expect, test, type Page } from '@playwright/test'

async function openGuide(page: Page) {
  await page.goto('/program')
  await page.getByRole('button', { name: 'Lihat gerakan' }).first().click()
  await expect(page.locator('model-viewer')).toHaveJSProperty('loaded', true)
}

test('five Blender animations work offline, with camera, playback, speed and pose controls', async ({ page, context }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('/program')
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
  await context.setOffline(true)
  await openGuide(page)
  const dialog = page.getByRole('dialog', { name: 'Panduan latihan kekuatan' })
  for (const name of ['Squat', 'Lunge', 'Calf raise', 'Glute bridge', 'Plank']) {
    await dialog.getByRole('button', { name, exact: true }).click()
    const model = page.locator('model-viewer')
    await model.scrollIntoViewIfNeeded()
    await expect(model).toHaveJSProperty('loaded', true)
    await expect(model).toHaveJSProperty('paused', false)
    await expect.poll(() => model.evaluate((el: any) => el.currentTime)).toBeGreaterThan(0.02)
    await dialog.getByRole('button', { name: 'Jeda animasi' }).click()
    await expect(model).toHaveJSProperty('paused', true)
    for (const [label, angle] of [['Depan', 90], ['Samping', 0], ['Belakang', -90], ['Atur ulang', 20]] as const) {
      await dialog.getByRole('button', { name: label, exact: true }).click()
      await expect.poll(() => model.evaluate((el: any) => Math.round(el.getCameraOrbit().theta * 180 / Math.PI))).toBe(angle)
    }
    const start = await model.evaluate((el: any) => el.getCameraOrbit().theta)
    const box = (await model.boundingBox())!
    await page.mouse.move(box.x + box.width * .7, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width * .2, box.y + box.height / 2, { steps: 12 })
    await page.mouse.up()
    await expect.poll(() => model.evaluate((el: any) => el.getCameraOrbit().theta)).not.toBe(start)
    await dialog.getByLabel('Lihat tahap gerakan').fill('50')
    await expect.poll(() => model.evaluate((el: any) => Math.abs(el.currentTime / el.duration - .5))).toBeLessThan(.01)
    await dialog.getByLabel('Kecepatan').selectOption('0.5')
    await expect(model).toHaveJSProperty('timeScale', .5)
    await page.screenshot({ path: `test-results/${name.replaceAll(' ', '-')}.png`, fullPage: true })
    await dialog.getByRole('button', { name: 'Putar animasi' }).click()
    await expect(model).toHaveJSProperty('paused', false)
  }
  expect(errors).toEqual([])
  await page.keyboard.press('Escape')
  await expect(dialog).not.toBeVisible()
})

test('reduced motion, themes, narrow layouts, keyboard, and reopening', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openGuide(page)
  const model = page.locator('model-viewer')
  await expect(model).toHaveJSProperty('paused', true)
  await expect(page.getByRole('button', { name: 'Putar animasi' })).toHaveCount(0)
  await page.getByLabel('Lihat tahap gerakan').fill('75')
  await expect.poll(() => model.evaluate((el: any) => el.currentTime / el.duration)).toBeCloseTo(.75)
  for (const width of [320, 412, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 })
    for (const theme of ['light', 'dark']) {
      await page.evaluate(value => { document.documentElement.dataset.theme = value }, theme)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
      const buttons = await page.locator('.strength-guide button:visible').evaluateAll(elements => elements.map(el => el.getBoundingClientRect().height))
      expect(buttons.every(height => height >= 44)).toBe(true)
    }
  }
  await page.getByRole('button', { name: 'Depan', exact: true }).focus()
  await page.keyboard.press('Enter')
  await expect.poll(() => model.evaluate((el: any) => Math.round(el.getCameraOrbit().theta * 180 / Math.PI))).toBe(90)
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Lihat gerakan' }).first().click()
  await expect(page.locator('model-viewer')).toHaveJSProperty('loaded', true)
})

test('failed model offers a static guide and a working retry', async ({ page }) => {
  await page.route('**/strength/squat.glb', route => route.abort())
  await page.goto('/program')
  await page.getByRole('button', { name: 'Lihat gerakan' }).first().click()
  await expect(page.getByText('Model 3D gagal dibuka. Petunjuk gerakan tetap tersedia.')).toBeVisible()
  await expect(page.getByRole('img', { name: 'Posisi Squat' })).toBeVisible()
  await page.unroute('**/strength/squat.glb')
  await page.getByRole('button', { name: 'Coba lagi' }).click()
  await expect(page.locator('model-viewer')).toHaveJSProperty('loaded', true)
})
