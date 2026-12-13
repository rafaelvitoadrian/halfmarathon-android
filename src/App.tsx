import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { BrowserRouter, HashRouter, Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'framer-motion'
import confetti from 'canvas-confetti'
import { useSystemDark } from './components/Sky'
import { confettiOptions, cssMotion, pageMotion } from './animation'
import { Modal, Shell } from './components/ui'
import { todayISO } from './domain/date'
import { appSchema, DEMO_TODAY, phaseInfo, type AppData, type Profile, type Run } from './domain/model'
import { generatePlan } from './domain/plan'
import { badges, earned, emptyData, loadData, saveRun, sessionFor, STORAGE_KEY, weekDone, weekForDate } from './domain/state'
import Welcome from './pages/Welcome'
import Dashboard from './pages/Dashboard'
import Log from './pages/Log'
import Onboarding from './pages/Onboarding'
import Program from './pages/Program'
import Race from './pages/Race'
import Settings, { type InstallPrompt } from './pages/Settings'

const Progress = lazy(() => import('./pages/Progress'))

import { android, androidTheme, saveAndroidJournal } from './android'

type Journal = { data: AppData; failed: boolean }
type Celebration = { title: string; details: string[] }

function RoutesView({ journal }: { journal?: Journal }) {
  const [data, setViewData] = useState(() => journal?.data ?? loadData())
  const latest = useRef(data)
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
  const weeks = useMemo(() => generatePlan(data), [data.profile, data.training, data.restarts, data.reducedWeeks])

  const setData = useCallback((update: AppData | ((current: AppData) => AppData)) => {
    const next = typeof update === 'function' ? update(latest.current) : update
    latest.current = next
    setViewData(next)
    if (!android) return Promise.resolve(true)
    return saveAndroidJournal(next).then(() => {
      setStorageError(false)
      return true
    }, () => {
      setStorageError(true)
      return false
    })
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

  async function record(run: Run) {
    const next = saveRun(latest.current, run)
    const newWeeks = generatePlan(next)
    const before = earned(data, weeks)
    const after = earned(next, newWeeks)
    const opened = badges.filter(item => !before.has(item.id) && after.has(item.id)).map(item => item.title)
    const session = sessionFor(weeks, run.sessionId)
    const week = session && weekForDate(weeks, session.date)
    const full = week && !weekDone(data, week) && weekDone(next, week)
    const newLong = run.km >= 5 && run.km > Math.max(0, ...data.runs.map(item => item.km))
    const phaseStart = week && week.index > 0 && week.phase !== weeks[week.index - 1].phase
      && !data.runs.some(item => sessionFor(weeks, item.sessionId)?.date && weekForDate(weeks, sessionFor(weeks, item.sessionId)!.date)?.phase === week.phase)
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
    {storageError && <p className="storage-warning" role="alert">{android ? 'Tempo tidak bisa mengakses berkas latihan. Ekspor data yang masih terbuka atau impor cadangan dari Pengaturan.' : 'Browser gagal menyimpan data. Ekspor cadangan di Pengaturan agar catatan tetap tersedia.'}</p>}
    <AnimatePresence mode="popLayout" initial={false}>
      <motion.div key={location.pathname} variants={reduced ? undefined : pageMotion} initial="initial" animate="enter" exit="exit" className="route-content">
        <Suspense fallback={<div className="panel skeleton-panel" role="status" aria-label="Memuat halaman"><div className="skeleton skeleton-short" /><div className="skeleton skeleton-long" /><div className="skeleton skeleton-long" /></div>}>
          <Routes location={location}>
            <Route path="/selamat-datang" element={data.demo ? <Welcome reduced={reduced} /> : <Navigate to="/" replace />} />
            <Route index element={<Dashboard data={data} weeks={weeks} today={today} reduced={reduced} onChange={setData} celebrateDemo={() => badgePreview('30 menit nonstop')} />} />
            <Route path="/program" element={<Program data={data} weeks={weeks} today={today} reduced={reduced} onChange={setData} />} />
            <Route path="/catat" element={<Log data={data} weeks={weeks} today={today} onSave={record} />} />
            <Route path="/progres" element={<Progress data={data} weeks={weeks} today={today} reduced={reduced} previewBadge={badgePreview} />} />
            <Route path="/pengaturan" element={<Settings theme={theme} data={data} weeks={weeks} onChange={setData} install={onInstall} installed={installed} />} />
            <Route path="/race" element={<Race data={data} today={today} reduced={reduced} onFinish={recordFinish} />} />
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
