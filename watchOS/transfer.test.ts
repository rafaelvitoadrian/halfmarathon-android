import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'
import { demoData } from '../src/domain/state'
import { parseJournal } from '../src/domain/journal'

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM })
try {
  const page = await browser.newPage({ viewport: { width: 360, height: 740 }, offline: true })
  page.setDefaultTimeout(5000)
  await page.setContent(await readFile(new URL('./Pindah-ke-Tempo.html', import.meta.url),'utf8'))
  const original = demoData()
  const load = async (content: string) => page.setInputFiles('#file', {
    name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(content)
  })
  await load('invalid')
  await page.getByText(/yang diekspor/).waitFor()
  assert(await page.isDisabled('#save'))
  await load(JSON.stringify(original))
  await page.getByText(/kelima angka/).waitFor()
  for (const invalid of ['20250229 1800 5000 2700 1', '20251231-2300-0-5-0', '20251231-1800-100-86401-0']) {
    await page.fill('#code',invalid)
    assert(await page.isDisabled('#save'))
  }
  await page.fill('#code','20251231 0700 5000 2700 1')
  await page.fill('#rpe','12')
  assert(await page.isDisabled('#save'))
  await page.fill('#rpe','6')
  await page.check('#nonstop')
  await page.getByText(/9:00 menit/).waitFor()
  const downloaded = page.waitForEvent('download')
  await page.click('#save')
  const data = await readFile(await (await downloaded).path(),'utf8')
  const result = parseJournal(data)
  assert.deepEqual(result.runs.slice(1),parseJournal(JSON.stringify(original)).runs)
  assert.deepEqual(result.runs[0],{
    id:'aw-2025-12-31-0700', date:'2025-12-31', time:'07:00', km:5, seconds:2700,
    rpe:6, pain:false, nonstop:true, retest:false, notes:'Apple Watch', sport:'Lari treadmill'
  })
  assert.deepEqual({...JSON.parse(data),runs:original.runs},JSON.parse(JSON.stringify(original)))
  await load(data)
  await page.getByText(/sudah ada/).waitFor()
  assert(await page.isDisabled('#save'))
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  console.log('OK • Transfer offline, validasi, impor Tempo, duplikasi, dan lebar 360 px')
} finally {
  await browser.close()
}
