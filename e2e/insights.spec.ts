import { test, expect } from '@playwright/test'

test('Weekly target, journal, load, records and forecasts', async ({page}) => {
  await page.goto('/progres')
  const panel = page.locator('.insights')
  await panel.getByText('Atur target mingguan').click()
  await panel.getByLabel('Target mingguan (km)').fill('16.5')
  await panel.getByText('Simpan target').click()
  await expect(panel.locator('progress')).toHaveAttribute('max','16.5')
  await page.reload()
  await expect(panel.locator('progress')).toHaveAttribute('max','16.5')
  await panel.getByLabel('Minggu sebelumnya').click()
  await panel.getByText('Beban',{exact:true}).click()
  await expect(panel.locator('.effort-row')).toHaveCount(5)
  await panel.getByText('Rekor',{exact:true}).click()
  await panel.locator('summary').filter({hasText:'5 km'}).first().click()
  await expect(panel.locator('details[open]')).toBeVisible()
  await panel.getByText('Prediksi',{exact:true}).click()
  await expect(panel.getByText('Zona pace latihan')).toBeVisible()
  await panel.getByText('Jurnal',{exact:true}).click()
  await panel.getByText('Kembali ke minggu ini').click()
  await panel.getByText('Ubah target').click()
  await panel.getByText('Hapus target').click()
  await expect(panel.locator('progress')).toHaveCount(0)
})

test('Rekam, jeda, simpan segmen lalu buka kembali rute GPS dari jurnal Android', async ({page})=>{
  await page.addInitScript(()=>{
    let active=false, recorded=false
    const points=Array.from({length:121},(_,i)=>[-620000,10681000+9*i,i*6,10*i,1])
    Object.assign(window,{
      androidBridge:{},
      Capacitor:{
        PluginHeaders:Object.entries({
          RunGPS:['control'],TempoJournal:['read','save'],SystemBars:['setStyle'],
          SkyGlass:['show','hide','systemTheme','addListener'],App:['addListener'],
        }).map(([name,methods])=>({name,methods:methods.map(name=>({name,rtype:name==='addListener'?'callback':'promise'}))})),
        nativeCallback:()=> 'gps-test',
        nativePromise:async(plugin:string,method:string,args:{action:string;offset:number;text:string})=>{
          if(plugin==='TempoJournal' && method==='read') return {text:localStorage.getItem('journal')??undefined}
          if(plugin==='TempoJournal' && method==='save') localStorage.setItem('journal',args.text)
          if(plugin==='RunGPS') {
            if(args.action==='start'||args.action==='resume') active=recorded=true
            if(args.action==='pause') active=false
            if(args.action==='clear') active=recorded=false
            const offset=recorded ? args.offset||0 : 0
            return {active,id:recorded?'gps1':'',points:recorded?points.slice(offset):[],offset,signal:true,
              elapsed:720000,meters:1200,started:Date.now()}
          }
          return {active:false,dark:false}
        },
      },
    })
  })
  await page.goto('/#/catat')
  const click=(name:string)=>page.getByRole('button',{name,exact:true}).click()
  await page.locator('.coach-settings summary').click()
  await click('Coba suara')
  await page.getByLabel('Pace (menit/km)').fill('09:00')
  await page.getByLabel('Interval lari dan jalan').check()
  await click('Simpan pengaturan lari')
  await expect(page.getByText('Pengaturan tersimpan.')).toBeVisible()
  await page.reload()
  const outbound:string[]=[]
  await page.route(/openstreetmap|osrm/i,req=>{outbound.push(req.request().url());return req.abort()})
  await click('Mulai GPS')
  await expect(page.locator('.live-path')).toHaveCount(1)
  await page.getByRole('button',{name:'Tampilkan seluruh lintasan'}).click()
  await expect(page.locator('.live-path')).toHaveAttribute('d',/L/)
  expect(outbound).toEqual([])
  await expect(page.locator('.live-race')).toContainText('1:12 lebih lambat · 133 m')
  await expect(page.locator('.live-phase')).toContainText('Lari')
  await click('Kunci tombol jeda')
  await expect(page.getByText('Jeda terkunci')).toBeDisabled()
  await click('Buka kunci jeda')
  await click('Jeda')
  await click('Lanjutkan')
  await click('Jeda')
  await click('Gunakan rekaman')
  await page.getByLabel('Nama rute').fill('Taman')
  await click('Buat segmen')
  await page.getByLabel('Nama segmen').fill('Putaran')
  await click('Simpan lari')
  await expect(page.getByText('Sesi tersimpan.')).toBeVisible()
  await expect(page.locator('.run-review')).toContainText('Evaluasi lari')
  await page.reload()
  await page.getByLabel('Ikuti rute tersimpan').selectOption({index:1})
  await page.getByText('Lihat segmen dan waktu').click()
  await expect(page.getByLabel('Nama segmen')).toHaveValue('Putaran')
  await page.getByText('Waktu per kilometer').click()
  await expect(page.getByText('Km 1',{exact:true})).toBeVisible()
})
