import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { BrowserRouter, HashRouter, Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'framer-motion'
import confetti from 'canvas-confetti'
import { useSystemDark } from './components/Sky'
import { confettiOptions, cssMotion, pageMotion } from './animation'
import { Modal, Shell } from './components/ui'
import { todayISO } from './domain/date'
import { appSchema, DEMO_TODAY, JOURNAL_ITEMS, phaseInfo, type AppData, type Profile, type Run } from './domain/model'
import { generatePlan } from './domain/plan'
import { badges, checkSessions, earned, emptyData, isDone, loadData, saveRun, sessionFor, STORAGE_KEY, weekDone, weekForDate } from './domain/state'
import type { OnCheck } from './components/Checklist'
import Welcome from './pages/Welcome'
import Feed from './pages/Feed'
const Groups = lazy(()=>import('./pages/Groups'))
const Profile = lazy(()=>import('./pages/Profile'))
import Dashboard from './pages/Dashboard'
import Log from './pages/Log'
import Onboarding from './pages/Onboarding'
import Program from './pages/Program'
import Race from './pages/Race'
import Settings, { type InstallPrompt } from './pages/Settings'

const Atlas = lazy(() => import('./pages/Atlas'))
const Activities = lazy(() => import('./pages/Activities'))
const Progress = lazy(() => import('./pages/Progress'))

import { android, androidTheme, saveAndroidJournal } from './android'

type Journal = { data: AppData; failed: boolean }
type Celebration = { title: string; details: string[] }

function RoutesView({ journal }: { journal?: Journal }) {
  const [data, setViewData] = useState(() => journal?.data ?? loadData())
  const latest = useRef(data)
  const committed = useRef(data)
  const readFailed = useRef(journal?.failed ?? false)
  const [localToday, setToday] = useState(todayISO)
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null)
  const [installed, setInstalled] = useState(() => window.matchMedia('(display-mode: standalone)').matches || Boolean((navigator as Navigator & { standalone?: boolean }).standalone))
  const [storageError, setStorageError] = useState(journal?.failed ?? false)
  const [celebration, setCelebration] = useState<Celebration | null>(null)
  const imported = useRef(false)
  const reduced = Boolean(useReducedMotion()) || data.reduceMotion
  const today = data.demo ? DEMO_TODAY : localToday
  const location = useLocation()
  const navigate = useNavigate()
  const weeks = useMemo(() => generatePlan(data), [data.profile, data.training, data.restarts, data.reducedWeeks, data.readiness])

  const setData = useCallback(async (update: AppData | ((current: AppData) => AppData), restore = false) => {
    // A failed read is never permission to overwrite the original journal with demo data.
    if (readFailed.current && !restore) return false
    const next = typeof update === 'function' ? update(latest.current) : update
    if ([next.runs, next.tests, next.skipped, next.checkedSessions].some(list => list && list.length > JOURNAL_ITEMS)) {
      setStorageError(true)
      return false
    }
    latest.current = next
    setViewData(next)
    if (!android) return true
    try {
      await saveAndroidJournal(next)
      committed.current = next
      readFailed.current = false
      setStorageError(false)
      return true
    } catch {
      if (latest.current === next) {
        latest.current = committed.current
        setViewData(committed.current)
      }
      setStorageError(true)
      return false
    }
  }, [])

  useEffect(() => {
    if (android) return
    if (imported.current) {
      imported.current = false
      return
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
      setStorageError(false)
    } catch {
      setStorageError(true)
    }
  }, [data])

  useEffect(() => {
    if (android) return
    function syncStorage(event: StorageEvent) {
      if (event.key !== STORAGE_KEY || !event.newValue) return
      try {
        const parsed = appSchema.safeParse(JSON.parse(event.newValue))
        if (parsed.success) {
          imported.current = true
          setData(parsed.data)
        }
      } catch {
        return
      }
    }
    window.addEventListener('storage', syncStorage)
    return () => window.removeEventListener('storage', syncStorage)
  }, [setData])

  const welcome = location.pathname === '/selamat-datang'
  const systemDark = useSystemDark()
  const theme = welcome || data.followSystem ? (systemDark ? 'dark' : 'light') : data.theme
  useLayoutEffect(() => {
    if (android) androidTheme(theme)
    document.documentElement.dataset.theme = theme
    document.documentElement.dataset.motion = reduced ? 'reduced' : 'full'
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#060b19' : '#cde7ff')

  }, [theme, reduced])

  useEffect(() => {
    window.scrollTo(0, 0)
    if (location.hash) requestAnimationFrame(() => document.getElementById(location.hash.slice(1))?.scrollIntoView())
  }, [location.pathname, location.hash])

  useEffect(() => {
    const previous = () => setToday(todayISO())
    const timer = window.setInterval(previous, 20_000)
    const installPrompt = (event: Event) => { event.preventDefault(); setPrompt(event as InstallPrompt) }
    const onInstalled = () => { setPrompt(null); setInstalled(true) }
    window.addEventListener('focus', previous)
    window.addEventListener('beforeinstallprompt', installPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', previous)
      window.removeEventListener('beforeinstallprompt', installPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  function celebrate(title: string, details: string[], size: 'small' | 'large' | 'race' = 'large') {
    if (size !== 'small') setCelebration({ title, details })
    if (reduced) return
    if (size === 'small') {
      void confetti({ ...confettiOptions, particleCount: 32, spread: 46, origin: { y: 0.72 }, scalar: 0.78 })
      return
    }
    const particles = size === 'race' ? 130 : 62
    for (const x of [0.18, 0.82]) {
      void confetti({ ...confettiOptions, particleCount: particles, spread: size === 'race' ? 116 : 86, startVelocity: size === 'race' ? 49 : 37, origin: { x, y: 0.57 } })
    }
  }

  const finishOnboarding = useCallback((profile: Profile) => {
    setData(current => emptyData(profile, current))
    navigate('/', { replace: true })
  }, [navigate, setData])

  const onCheck: OnCheck = async (week, sessions, checked) => {
    const previous = latest.current
    const next = checkSessions(previous, sessions, today, checked)
    if (next === previous) return true
    if (!(await setData(next))) return false
    if (checked && latest.current === next && !weekDone(previous, week) && weekDone(next, week)) {
      const before = earned(previous, weeks)
      const after = earned(next, weeks)
      const opened = badges.filter(b => !before.has(b.id) && after.has(b.id)).map(b => b.title)
      celebrate('Minggu ' + (week.index + 1) + ' selesai!', ['Semua sesi wajib sudah dilakukan.', ...opened])
    }
    return true
  }

  async function record(run: Run) {
    const next = saveRun(latest.current, run)
    const newWeeks = next.reducedWeeks === data.reducedWeeks ? weeks : generatePlan(next)
    const before = earned(data, weeks)
    const after = earned(next, newWeeks)
    const opened = badges.filter(item => !before.has(item.id) && after.has(item.id)).map(item => item.title)
    const session = sessionFor(weeks, run.sessionId)
    const week = session && weekForDate(weeks, session.date)
    const full = week && !weekDone(data, week) && weekDone(next, week)
    const newLong = run.km >= 5 && run.km > Math.max(0, ...data.runs.map(item => item.km))
    const phaseStart = week && week.index > 0 && week.phase !== weeks[week.index - 1].phase
      && !weeks.some(item => item.phase === week.phase && item.sessions.some(s => s.km > 0 && isDone(data, s)))
    const details = [...opened]
    if (full) details.push('Semua sesi minggu ' + (week.index + 1) + ' selesai')
    if (newLong) details.push('Jarak terjauh baru · ' + run.km.toLocaleString('id-ID') + ' km')
    if (phaseStart) details.push('Fase ' + phaseInfo[week.phase].name + ' dimulai')
    if (!(await setData(next))) return false
    celebrate(details.length > 1 ? 'Pencapaian baru!' : details[0] ?? 'Sesi selesai', details, details.length ? 'large' : 'small')
    return true
  }

  async function recordFinish(seconds: number) {
    const next = { ...data, raceFinish: seconds }
    const before = earned(data, weeks)
    const after = earned(next, weeks)
    if (!(await setData(next))) return false
    celebrate('Kamu finis half marathon!', badges.filter(item => !before.has(item.id) && after.has(item.id)).map(item => item.title), 'race')
    return true
  }

  const badgePreview = (title: string) => celebrate(title, ['Pencapaian yang sudah terbuka'])
  const onInstall = prompt ? async () => {
    try {
      await prompt.prompt()
      const result = await prompt.userChoice
      if (result.outcome === 'accepted') setInstalled(true)
    } finally {
      setPrompt(null)
    }
  } : undefined

  const onboarding = location.pathname === '/onboarding'
  const page = <>
    {storageError && <p className="storage-warning" role="alert">{readFailed.current ? 'Jurnal tidak terbaca. Penyimpanan dikunci untuk melindungi data. Pulihkan cadangan di Pengaturan.' : android ? 'Perubahan belum tersimpan. Periksa ruang penyimpanan atau batas 5.000 catatan.' : 'Browser gagal menyimpan data. Ekspor cadangan di Pengaturan agar catatan tetap tersedia.'}</p>}
    <AnimatePresence mode="popLayout" initial={false}>
      <motion.div key={location.pathname} variants={reduced ? undefined : pageMotion} initial="initial" animate="enter" exit="exit" className="route-content">
        <Suspense fallback={<div className="panel skeleton-panel" role="status" aria-label="Memuat halaman"><div className="skeleton skeleton-short" /><div className="skeleton skeleton-long" /><div className="skeleton skeleton-long" /></div>}>
          <Routes location={location}>
            <Route path="/selamat-datang" element={data.demo ? <Welcome reduced={reduced} /> : <Navigate to="/" replace />} />
            <Route index element={<Feed data={data} today={today} weeks={weeks} save={setData}/>} />
            <Route path="/grup" element={<Groups data={data} today={today} save={setData}/>} />
            <Route path="/profil" element={<Profile data={data} today={today} weeks={weeks} save={setData}/>} />
            <Route path="/latihan" element={<Dashboard onCheck={onCheck} data={data} weeks={weeks} today={today} reduced={reduced} onChange={setData} celebrateDemo={() => badgePreview('30 menit nonstop')} />} />
            <Route path="/peta" element={<Atlas data={data} today={today} save={setData} />} />
            <Route path="/aktivitas/:id?" element={<Activities save={setData} weeks={weeks} data={data} today={today}/>} />
            <Route path="/program" element={<Program onCheck={onCheck} data={data} weeks={weeks} today={today} reduced={reduced} onChange={setData} />} />
            <Route path="/catat" element={<Log key={location.search} onChange={setData} data={data} weeks={weeks} today={today} onSave={record} />} />
            <Route path="/progres" element={<Progress onChange={setData} data={data} weeks={weeks} today={today} reduced={reduced} previewBadge={badgePreview} />} />
            <Route path="/pengaturan" element={<Settings theme={theme} data={data} weeks={weeks} onChange={setData} install={onInstall} installed={installed} />} />
            <Route path="/race" element={<Race save={setData} data={data} today={today} reduced={reduced} onFinish={recordFinish} />} />
            <Route path="/onboarding" element={<Onboarding onFinish={finishOnboarding} reduced={reduced} replacing={!data.demo} />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </motion.div>
    </AnimatePresence>
  </>
  return <MotionConfig reducedMotion={reduced ? 'always' : 'never'} transition={reduced ? { duration: 0 } : undefined}>
    <style>{cssMotion}</style>
    {onboarding || welcome ? page : <Shell data={data} theme={theme} reduced={reduced} onTheme={() => setData(current => ({ ...current, followSystem: false, theme: theme === 'dark' ? 'light' : 'dark' }))}>{page}</Shell>}
    {celebration && <Modal title={celebration.title} close={() => setCelebration(null)} celebration>
      <img className="prize" src="/welcome/medal.webp" width="100" height="100" alt="" />
      {celebration.details.length > 1 && <ul>{celebration.details.map(item => <li key={item}>{item}</li>)}</ul>}
      {celebration.details.length === 1 && celebration.details[0] !== celebration.title && <p>{celebration.details[0]}</p>}
      <div className="form-actions"><button className="button primary" onClick={() => setCelebration(null)}>Lanjutkan</button><Link className="text-link" to="/progres" onClick={() => setCelebration(null)}>Lihat pencapaian</Link></div>
    </Modal>}
  </MotionConfig>
}

export default function App({ journal }: { journal?: Journal }) {
  const Router = android ? HashRouter : BrowserRouter
  return <Router><RoutesView journal={journal} /></Router>
}
