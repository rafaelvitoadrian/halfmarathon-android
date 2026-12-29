// Exercise a fresh debug APK on the disposable CI emulator using WebView's debug socket.
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { setTimeout as wait } from 'node:timers/promises'
import assert from 'node:assert/strict'

const folder = 'test-results/emulator'
mkdirSync(folder, { recursive: true })
const pkg = 'id.tempo.halfmarathon.preview'
const adb = (...args) => execFileSync('adb', args, { timeout: 80000, maxBuffer: 16000000 })
const shell = (...args) => adb('shell', ...args).toString().trim()
assert.equal(shell('getprop', 'ro.kernel.qemu'), '1', 'Requires a disposable emulator')
function screenshot(name) {
  // Scale before artifact upload so the gallery can be downloaded on mobile.
  const frame = adb('exec-out', 'screencap', '-p')
  writeFileSync(folder + '/' + name + '.png', execFileSync('convert', ['png:-', '-resize', '540x1170>', 'png:-'], { input: frame, maxBuffer: 8000000 }))
}
async function until(action, description, timeout = 75000) {
  const deadline = Date.now() + timeout
  let last
  while (Date.now() < deadline) {
    try {
      const value = await action()
      if (value) return value
    } catch (error) { last = error }
    await wait(300)
  }
  throw new Error(description, { cause: last })
}
// Only the disposable emulator's launcher may be stopped. Never dismiss a Tempo ANR.
async function pressBack() {
  let recovered = false
  await until(() => {
    const focus = shell('dumpsys','window').split('\n').find(line=>line.includes('mCurrentFocus=')) ?? ''
    if (!recovered && focus.includes('Application Not Responding: com.android.launcher3}')) {
      console.log('Launcher emulator macet, pulihkan fokus sebelum mengirim tombol Kembali')
      shell('am','force-stop','com.android.launcher3')
      recovered = true
      return false
    }
    return focus.includes(pkg + '/')
  }, 'Tempo harus menerima input sebelum uji tombol Kembali', 30000)
  shell('input','keyevent','4')
}
async function openWebView() {
  const pid = await until(() => shell('pidof', pkg), 'Tempo belum berjalan')
  adb('forward', 'tcp:9223', 'localabstract:webview_devtools_remote_' + pid)
  const address = await until(async () => {
    const pages = await (await fetch('http://127.0.0.1:9223/json/list')).json()
    return pages.find(p => p.type === 'page' && p.url.startsWith('https://localhost'))?.webSocketDebuggerUrl
  }, 'WebView belum tersedia')
  const socket = new WebSocket(address.replace(/^ws:\/\/[^/]+/, 'ws://127.0.0.1:9223'))
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('WebView socket closed')), 45000)
    socket.onopen = () => { clearTimeout(timeout); resolve() }
    socket.onerror = reject
  })
  let id = 0
  const pending = new Map()
  socket.onmessage = message => {
    const response = JSON.parse(message.data)
    pending.get(response.id)?.(response)
    pending.delete(response.id)
  }
  const send = async (method, params = {}) => {
    const request = ++id
    const result = new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('WebView timeout: ' + method)), 45000)
      pending.set(request, data => { clearTimeout(timer); resolve(data) })
    })
    socket.send(JSON.stringify({ id: request, method, params }))
    const reply = await result
    if (reply.error || reply.result.exceptionDetails) throw Error(JSON.stringify(reply))
    return reply.result
  }
  const evaluate = async expression => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result.value
  return { socket, evaluate, send }
}
async function run(theme) {
  shell('pm', 'clear', pkg)
  shell('cmd', 'uimode', 'night', theme === 'dark' ? 'yes' : 'no')
  await wait(3500)
  console.log('Requested mode', theme, shell('cmd','uimode','night'))
  console.log(shell('am', 'start', '-n', pkg + '/id.tempo.halfmarathon.MainActivity'))
  await wait(7500)
  const { socket, evaluate, send } = await openWebView()
  console.log('WebView ready', await evaluate('[document.readyState,location.hash,document.documentElement.dataset.theme,document.body.innerText.slice(0,120)]'))
  const has = selector => until(() => evaluate('!!document.querySelector(' + JSON.stringify(selector) + ')'), selector)
  const click = async selector => {
    await has(selector)
    await evaluate('document.querySelector(' + JSON.stringify(selector) + ').click(); true')
    await wait(550)
  }
  const snap = async (name, selector) => {
    await has(selector)
    await evaluate('document.fonts.ready.then(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))))')
    await wait(1450)
    const state = await evaluate('[document.documentElement.dataset.theme,innerWidth,document.documentElement.scrollWidth]')
    console.log(theme, name, state)
    screenshot(theme + '-' + name)
    assert.equal(state[0], theme)
    assert(state[2] <= state[1] + 1, 'Konten melebar pada ' + name)
  }
  const go = async (route, name, selector) => {
    await evaluate('location.hash=' + JSON.stringify('#/' + route))
    await wait(550)
    await snap(name, selector)
  }
  try {
    await snap('01-sambutan', '.welcome[data-glass=true]')
    await click('.see-demo')
    await snap('02-beranda', '.social-feed')
    // Repeated same-theme transitions queue hide and show on separate threads.
    for (let i = 0; i < 3; i++) {
      await evaluate('location.hash = "#/selamat-datang"')
      await has('.welcome[data-glass=true]')
      await click('.see-demo')
      await has('.social-feed')
    }
    await go('grup','29-grup','.group-page')
    await go('profil','30-profil','.profile-overview')
    await go('peta','31-peta','.atlas-canvas')
    await go('latihan','32-hari-ini','.dashboard')
    const readJournal = () => JSON.parse(shell('run-as', pkg, 'cat', 'files/tempo-progress.json'))
    const original = readJournal()
    await click('.readiness-open')
    await snap('27-kesiapan','.check-body')
    for (const value of ['fair','low','fine']) await click('.check-body input[value="'+value+'"]')
    await click('.check-body button.primary')
    await until(()=>readJournal().readiness?.[0]?.energy==='low','Cek harian tersimpan di JSON')
    await until(()=>evaluate('document.querySelector(".recovery h2")?.textContent==="Kurangi intensitas"'),'Saran harian')
    console.log('Cek harian dan saran adaptif lulus')
    await click('.hero .session-check input')
    await until(() => readJournal().checkedSessions?.length === 1, 'Centang hari tersimpan')
    await click('.week-strip button.current-day')
    await until(() => readJournal().checkedSessions?.length === 0, 'Centang hari dibatalkan')
    await click('.week-panel .week-check button')
    await click('.modal .form-actions .primary')
    await until(() => readJournal().checkedSessions?.length === 1, 'Centang mingguan tersimpan')
    assert.deepEqual(readJournal().runs, original.runs)
    await click('.hero-guide')
    await snap('03-panduan-sesi', '.modal')
    await pressBack()
    await until(() => evaluate('!document.querySelector(".modal")'), 'Back menutup dialog')
    await go('program', '04-program', '.week-list')
    // Exercise offline poster recovery on the software GPU. Playwright covers the 13 GLBs.
    await send('Network.enable')
    await send('Network.setBlockedURLs', { urls: ['*model-viewer-*.js*'] })
    await click('.library-intro button')
    for (const [i, name] of [[1,'05-kekuatan'], [2,'06-pemanasan'], [3,'07-pendinginan']]) {
      if (i > 1) await click('.strength-movements button:nth-child(' + i + ')')
      await until(() => evaluate('document.querySelector(".strength-figure")?.naturalWidth > 0'), 'Poster gerakan tersedia')
      await snap(name, '.strength-guide')
    }
    await click('.modal-close')
    await send('Network.setBlockedURLs', { urls: [] })
    await send('Network.disable')
    await go('catat', '08-catat', '.log-layout')
    await click('.history-item')
    await snap('09-edit', '.log-layout')
    await go('catat?tes=1', '10-tes', '.log-layout')
    await go('progres', '11-progres', '.progress-metrics')
    await click('.standings-head')
    await snap('25-peringkat','.standings-head[aria-expanded=true]')
    await click('.standings-head')
    await evaluate('document.querySelector(".badge-grid").scrollIntoView()')
    await snap('12-lencana', '.badge-open')
    await click('.badge-open')
    await snap('13-selebrasi', '.celebration-modal')
    await click('.modal-close')
    await go('pengaturan', '14-pengaturan', '.settings-grid')
    for (const [selector, name] of [['.backup-card','15-cadangan'],['.training-settings','16-konfigurasi'],['.calculator','17-kalkulator']]) {
      await evaluate('document.querySelector("' + selector + '").scrollIntoView()')
      await snap(name, selector)
    }
    await go('race', '18-lomba', '.race-screen')
    await has('.race-plan tbody')
    assert.equal(await evaluate('document.querySelectorAll(".race-plan tbody tr").length'),5)
    await evaluate('document.querySelector(".race-plan").scrollIntoView();true')
    await snap('28-strategi-lomba','.race-plan')
    await click('.race-plan form button.primary')
    await until(()=>readJournal().racePlan?.target===12300, 'Strategi lomba tersimpan di JSON')
    console.log('Strategi lomba tersimpan di Android')
    await go('onboarding', '19-nama', '.onboarding-form')
    await evaluate(`const input = document.querySelector('input[autocomplete=given-name]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input, 'Raka'); input.dispatchEvent(new Event('input', { bubbles: true })); true`)
    await click('.onboarding-actions .primary')
    await snap('20-tanggal', '.onboarding-form input[type=date]')
    await click('.onboarding-actions .primary')
    await snap('21-frekuensi', '.choice-group')
    await pressBack()
    await has('.onboarding-form input[type=date]')
    const journal = JSON.parse(shell('run-as', pkg, 'cat', 'files/tempo-progress.json'))
    assert(journal.demo && journal.runs.length > 0)
    if (theme === 'dark') {
      shell('pm','grant',pkg,'android.permission.ACCESS_COARSE_LOCATION')
      shell('pm','grant',pkg,'android.permission.ACCESS_FINE_LOCATION')
      shell('pm','grant',pkg,'android.permission.POST_NOTIFICATIONS')
      shell('cmd','location','set-location-enabled','true')
      await evaluate('location.hash="#/catat"')
      const gpsButton = async name => {
        await until(()=>evaluate('Array.from(document.querySelectorAll(".insights button")).some(b=>!b.disabled && b.textContent.trim()==='+JSON.stringify(name)+')'), name)
        await evaluate('Array.from(document.querySelectorAll(".insights button")).find(b=>b.textContent.trim()==='+JSON.stringify(name)+').click();true')
      }
      // Use a deterministic pedestrian route and simulated GPS on the Android emulator.
      await evaluate(`(() => {
        const get = window.fetch.bind(window)
        const step = (type,coordinates)=>({maneuver:{type,modifier:'left'},name:'Melati',geometry:{coordinates}})
        window.fetch=(url,...args)=>String(url).startsWith('https://routing.openstreetmap.de/')
          ? Promise.resolve(new Response(JSON.stringify({code:'Ok',routes:[{legs:[{steps:[
              step('depart',[[106.81,-6.2],[106.811,-6.2]]),
              step('turn',[[106.811,-6.2],[106.811,-6.199]]),
              step('arrive',[[106.811,-6.199]])
            ]}]}]}))) : get(url,...args)
        return true
      })()`)
      await gpsButton('Buka peta jalan')
      await gpsButton('Buat rute')
      await has('.map-canvas.leaflet-container')
      for(const offset of [95,185]) {
        await evaluate(`(() => {
          const el=document.querySelector('.map-canvas')
          const bounds=el.getBoundingClientRect()
          el.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:bounds.left+${offset},clientY:bounds.top+${offset}}))
          return true
        })()`)
        await wait(500)
      }
      await gpsButton('Hitung rute')
      await has('.insights input[maxlength="64"]')
      await evaluate(`const routeInput=document.querySelector('.insights input[maxlength="64"]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(routeInput, 'Taman'); routeInput.dispatchEvent(new Event('input', { bubbles: true })); true`)
      await gpsButton('Simpan dan ikuti')
      await until(()=>readJournal().courses?.[0]?.name==='Taman','Rute tidak tersimpan')
      await snap('23-peta','.next-turn')
      await gpsButton('Tutup peta jalan')
      await click('.coach-settings summary')
      await gpsButton('Coba suara')
      await until(()=>shell('logcat','-d','-s','TempoAudio:D').includes('Local cue completed'),'Audio lokal belum selesai',25000)
      console.log('Audio Indonesia diputar sampai selesai')
      await click('.coach-settings summary')
      await gpsButton('Mulai GPS')
      await has('.insights .insight-value')
      const fix = async longitude => {
        adb('emu','geo','fix',String(longitude),'-6.20000')
        await wait(3100)
      }
      for(let i=0;i<6;i++) await fix(106.81 + i*0.00009)
      await until(()=>evaluate('document.querySelector(".next-turn")?.innerText.includes("Belok kiri")'),'Belokan GPS')
      await snap('24-belokan','.next-turn')
      await has('.live-race .ghost')
      for(let i=0;i<6;i++) await fix(106.81045)
      await until(()=>evaluate('document.querySelector(".live-status")?.textContent==="Jeda otomatis"'),'Jeda otomatis',12000)
      const pausedClock=()=>evaluate('document.querySelector(".live-stats b").textContent')
      const initialClock=await pausedClock()
      await fix(106.81045)
      assert.equal(await pausedClock(),initialClock)
      await snap('26-jeda-otomatis','.live-run')
      for(let i=1;i<=4;i++) await fix(106.81045+i*0.00009)
      await until(()=>evaluate('document.querySelector(".live-status")?.textContent==="GPS aktif"'),'Lanjut otomatis')
      assert.notEqual(await pausedClock(),initialClock)
      console.log('Jeda otomatis, waktu aktif dan lanjut otomatis lulus')
      await gpsButton('Jeda')
      await gpsButton('Lanjutkan')
      await gpsButton('Jeda')
      await gpsButton('Gunakan rekaman')
      await snap('22-gps','.form-panel .route-map')
      await click('.form-panel button[type=submit]')
      await until(()=>readJournal().runs.some(r=>r.track?.length>=2 && r.km>=0.01),'Rute GPS belum tersimpan')
      await has('.run-review')
      console.log('Evaluasi lari GPS lulus')
    }
  } finally { socket.close() }
}
try {
  await wait(20000)
  shell('wm', 'size', '720x1560')
  shell('wm', 'density', '280')
  await wait(8000)
  shell('input', 'keyevent', '224')
  shell('wm', 'dismiss-keyguard')
  shell('settings', 'put', 'system', 'screen_off_timeout', '1800000')
  console.log('AVD', shell('wm','size'), shell('wm','density'))
  adb('install', '-r', 'android/app/build/outputs/apk/debug/app-debug.apk')
  for (const theme of ['light','dark']) await run(theme)
} catch (error) {
  console.error(error)
  try {
    console.error(shell('dumpsys', 'window').split('\n').filter(line => line.includes('mCurrentFocus')))
  } catch { console.error('Emulator unavailable') }
  try { screenshot('failure') } catch { console.error('Cannot capture emulator') }
  try {
    console.log(shell('logcat','-d','-s','Capacitor/Console','AndroidRuntime','Capacitor','chromium').split('\n').filter(line => !line.includes('data:') && !line.includes('callbackId')).slice(-30).map(line=>line.slice(0,220)))
    console.error(shell('logcat', '-d', '-t', '600').split('\n').filter(s => /Capacitor\/Console|AndroidRuntime|chromium|Shader/.test(s)).slice(-30))
  } catch { console.error('No logs available') }
  throw error
}
