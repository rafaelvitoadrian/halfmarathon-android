import { expect, test, type Page } from '@playwright/test'

test('Rute jalan kaki tersimpan dengan petunjuk saat offline',async({page})=>{
  await page.route('https://tile.openstreetmap.org/**',r=>r.abort())
  await page.route('https://routing.openstreetmap.de/**',r=>{
    const step=(type:string,coordinates:number[][])=>({maneuver:{type,modifier:'left'},geometry:{coordinates},name:'Melati'})
    return r.fulfill({json:{code:'Ok',routes:[{legs:[{steps:[
      step('depart',[[106.82,-6.18],[106.82,-6.17]]),
      step('turn',[[106.82,-6.17],[106.81,-6.17]]),
      step('arrive',[[106.81,-6.17]])
    ]}]}]}})
  })
  await page.goto('/catat')
  await page.getByText('Buka peta jalan').click()
  await page.getByText('Buat rute').click()
  const map=page.locator('.map-canvas')
  await map.click({position:{x:95,y:95}})
  await map.click({position:{x:190,y:190}})
  await page.getByText('Hitung rute').click()
  await page.getByLabel('Nama rute baru').fill('Putaran Melati')
  await page.getByText('Simpan dan ikuti').click()
  await expect(page.getByText('Petunjuk jalan kaki')).toBeVisible()
  await page.reload()
  await expect(page.locator('.insights .route-map path').first()).toHaveAttribute('d', /^M[0-9.]+ [0-9.]+L[0-9.]+ [0-9.]+/)
  await page.getByText('Petunjuk jalan kaki').click()
  await expect(page.getByText('Belok kiri · Melati')).toBeVisible()
  await page.getByText('Hapus rute',{exact:true}).click()
  await page.getByText('Ya, hapus rute').click()
  await expect(page.getByText('Petunjuk jalan kaki')).toHaveCount(0)
})

test('Dua pelari dapat bertukar hasil tanpa membagikan koordinat dan tanpa skor ganda', async({browser,page})=>{
  async function setup(p:Page,alias:string){
    await p.goto('/progres')
    await p.getByText('Peringkat teman').click()
    await p.getByLabel('Nama grup').fill('Pagi')
    await p.getByLabel('Nama samaran').fill(alias)
    await p.getByText('Simpan grup').click()
    await p.getByText('Bagikan hasil saya').click()
    return p.getByLabel('Kode hasil tanpa lokasi').inputValue()
  }
  const code=await setup(page,'Sari')
  const other=await browser.newPage({baseURL:new URL(page.url()).origin})
  await setup(other,'Laras')
  for(let i=0;i<2;i++){
    await other.getByLabel('Kode hasil teman').fill(code)
    await other.getByText('Periksa kode').click()
    await other.getByText('Simpan hasil teman').click()
    await expect(other.locator('.rank-row')).toHaveCount(2)
  }
  await other.reload()
  await other.getByText('Peringkat teman').click()
  await expect(other.locator('.rank-row')).toHaveCount(2)
  await other.getByText('Kelola hasil minggu ini').click()
  await other.getByText('Hapus',{exact:true}).click()
  await expect(other.locator('.rank-row')).toHaveCount(1)
  await other.close()
})
