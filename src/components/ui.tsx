import { createPortal } from 'react-dom'
import { useEffect, useId, useRef, type ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { Map, Activity, CircleDot, UsersRound, UserRound, ArrowUpRight, Award, CalendarDays, ChartNoAxesCombined, ChevronRight, CircleHelp, Flag, Flame, Footprints, House, Moon, Mountain, Route, Settings, Sun, Timer, Trophy, X, Zap } from 'lucide-react'
import { animate, AnimatePresence, motion } from 'framer-motion'
import { buttonMotion, checkMotion, duration, easing, navSpring, popMotion } from '../animation'
import type { AppData, Session } from '../domain/model'
import { clock, oneDecimal } from '../domain/date'
import { fiveKAt, zones } from '../domain/plan'

const tabs = [
  { to: '/', label: 'Beranda', icon: House },
  { to: '/peta', label: 'Peta', icon: Map },
  { to: '/catat', label: 'Rekam', icon: CircleDot },
  { to: '/grup', label: 'Grup', icon: UsersRound },
  { to: '/progres', label: 'Anda', icon: UserRound },
]
const desktopTabs = [...tabs,
  { to: '/aktivitas', label: 'Aktivitas', icon: Activity },
  { to: '/latihan', label: 'Hari Ini', icon: Timer },
  { to: '/program', label: 'Program', icon: CalendarDays },
  { to: '/pengaturan', label: 'Pengaturan', icon: Settings },
]
const personal = [['/progres','Progres'], ['/aktivitas','Aktivitas'], ['/profil','Profil']]

export const achievementIcons = { timer: Timer, footprints: Footprints, route: Route, mountain: Mountain, flame: Flame, zap: Zap, medal: Award, trophy: Trophy }

export function Logo({ onClick }: { onClick?: () => void }) {
  return <Link className="logo" to="/" onClick={onClick} aria-label="Tempo, Beranda">
    <img className="tempo-mark" src="/ikon-192.png" width="32" height="32" alt=""/><span>tempo</span>
  </Link>
}

export function Shell({ data, theme, reduced, onTheme, children }: {
  data: AppData; theme: AppData['theme']; reduced: boolean; onTheme: () => void; children: ReactNode
}) {
  const {pathname}=useLocation()
  const page='/'+pathname.split('/')[1]
  const you=personal.some(([url])=>page===url)
  const active=you?'/progres':['/latihan','/program','/race'].includes(page)?'/':page
  const title=tabs.find(t=>t.to===active)?.label??'Tempo'
  return <div className="app-shell runner-ui" data-section={page.slice(1)||'beranda'}>
    <aside className="sidebar">
      <Logo />
      <div className="sidebar-content">
        <nav aria-label="Navigasi utama" className="desktop-nav">
          {desktopTabs.map(({ to, label, icon: Icon }) => <NavLink to={to} end={to === '/'} key={to} className="desktop-tab">
            <Icon size={19} strokeWidth={1.9} /><span>{label}</span>
          </NavLink>)}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-target"><span className="sidebar-target-icon"><Flag size={17} /></span><div><small>Target race</small><strong>Half Marathon</strong></div><Link to="/race" aria-label="Buka layar race"><ArrowUpRight size={15} /></Link></div>
        </div>
      </div>
    </aside>
    <div className="workspace">
      <header className="topbar">
        <div className="topbar-desktop">Tempo <ChevronRight size={14} /> <strong>Ruang lari pribadi</strong></div>
        <div className="topbar-mobile"><strong>{title}</strong></div>
        <div className="topbar-tools">
          {data.demo && <Link to="/onboarding" className="demo-pill"><i /> <span>Mode demo</span><ArrowUpRight size={13} /></Link>}
          <motion.button {...(reduced ? {} : buttonMotion)} className="icon-button theme-button" onClick={onTheme} aria-label={theme === 'light' ? 'Aktifkan mode gelap' : 'Aktifkan mode terang'}>{theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}</motion.button>
          <Link className="icon-button" aria-label="Pengaturan profil" to="/pengaturan"><Settings size={22}/></Link>
        </div>
      </header>
      {you&&pathname===page&&<nav className="sub-tabs" aria-label="Anda">{personal.map(([url,name])=><NavLink to={url} key={url}>{name}</NavLink>)}</nav>}
      <main id="konten" className="main-content">{children}</main>
    </div>
    <nav aria-label="Navigasi bawah" className="bottom-nav">
      {tabs.map(({ to, label, icon: Icon }) => {
        const isActive=to===active
        return <Link key={to} to={to} aria-current={isActive?'page':undefined} className="bottom-tab">
          {isActive && <motion.span className="bottom-indicator" layoutId={reduced ? undefined : 'tab-aktif'} transition={navSpring}/>}
          <motion.span className="bottom-icon" key={String(isActive)} initial={isActive && !reduced ? {scale:.85}:false} animate={{scale:1}} transition={navSpring}>
            <Icon size={24} strokeWidth={isActive ? 2.5 : 1.8}/>
          </motion.span>
          <span>{label}</span>
        </Link>
      })}
    </nav>
  </div>
}

export function Counter({ value, format = String, reduced, from = 0 }: { value: number; format?: (n: number) => string; reduced: boolean; from?: number }) {
  const animated = useRef<HTMLSpanElement>(null)
  const formatter = useRef(format)
  useEffect(() => { formatter.current = format }, [format])
  useEffect(() => {
    const el = animated.current
    if (!el || reduced || from === value) return
    const animation = animate(from, value, {
      duration: duration.charge, ease: easing,
      onUpdate: n => {
        const text = formatter.current(n)
        if (el.textContent !== text) el.textContent = text
      },
    })
    return () => animation.stop()
  }, [value, reduced, from])
  return <span className="tabular"><span ref={animated} aria-hidden>{format(reduced || from === value ? value : from)}</span><span className="sr-only">{format(value)}</span></span>
}

export function WeekRing({ ratio, reduced }: { ratio: number; reduced: boolean }) {
  const clip = useId()
  const progress = Number.isFinite(ratio) ? Math.max(0, Math.min(1, ratio)) : 0
  const halves = [
    { id: clip + '-right', x: 17, from: -180, angle: -180 + Math.min(180, progress * 360) },
    { id: clip + '-left', x: 0, from: 0, angle: Math.max(0, progress * 360 - 180) },
  ]
  return <svg width="34" height="34" viewBox="0 0 34 34" className="week-ring" aria-hidden>
    <defs>{halves.map(half => <clipPath id={half.id} key={half.id}><rect x={half.x} y="0" width="17" height="34" /></clipPath>)}</defs>
    <circle cx="17" cy="17" r="12" stroke="var(--peach-deep)" strokeWidth="3" fill="none" />
    {progress > 0 && halves.map(half => <g key={half.id} clipPath={'url(#' + half.id + ')'}>
      <motion.path d="M17 5 A12 12 0 0 1 17 29" stroke="var(--accent)" strokeWidth="3" fill="none"
        style={{ transformOrigin: '17px 17px', transformBox: 'view-box' }} initial={reduced ? false : { rotate: half.from }}
        animate={{ rotate: half.angle }} transition={{ duration: reduced ? 0 : duration.charge, ease: easing }} />
    </g>)}
  </svg>
}

export function CheckMark() {
  return <svg viewBox="0 0 24 24" width="23" height="23" fill="none" aria-hidden>
    <motion.path d="m5 12 4 4 10-9" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" {...checkMotion} />
  </svg>
}

export function paceLabel(data: AppData, session: Session) {
  const pace = zones(fiveKAt(data, session.date), data.training)[session.kind]
  if (pace.length === 0) return 'Usaha ringan'
  const [start, end] = pace
  return (start === end ? clock(start) : clock(start) + '–' + clock(end)) + ' menit/km'
}

export function SessionDetails({ session, data }: { session: Session; data: AppData }) {
  return <div className="session-details">
    <div className="session-tags">
      <span><Route size={15} /> {session.km > 0 ? oneDecimal(session.km) + ' km' : (session.minutes ?? 18) + ' menit'}</span>
      <span><Timer size={15} /> {paceLabel(data, session)}</span>
      <span><Footprints size={15} /> {session.ratio}</span>
      {session.raceSegmentKm && <span><Flag size={15} /> {oneDecimal(session.raceSegmentKm)} km di {paceLabel(data, { ...session, kind: 'target' })}</span>}
    </div>
    <p>{session.detail}</p>
  </div>
}

export function Empty({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return <div className="empty-state">
    <svg viewBox="0 0 120 94" className="runner-illustration" aria-hidden>
      <circle cx="60" cy="47" r="40" fill="var(--peach)" />
      <path d="M16 82h88" stroke="var(--peach-deep)" strokeWidth="3" strokeLinecap="round" />
      <g className="runner-body" fill="none" stroke="var(--accent)" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="72" cy="25" r="7" fill="var(--accent)" strokeWidth="1" />
        <path d="m67 36-11 17 12 11-3 15M56 53 45 67l-15 2M64 38l13 8 12-4M63 39l-14-1-8 9" />
      </g>
    </svg>
    <strong>{title}</strong><p>{text}</p>{action}
  </div>
}

export function Modal({ title, children, close, celebration = false }: { title: string; children: ReactNode; close: () => void; celebration?: boolean }) {
  const titleId = useId()
  const beforeModal = useRef<HTMLElement | null>(document.activeElement instanceof HTMLElement ? document.activeElement : null)
  useEffect(() => {
    const root = document.getElementById('root')
    if (root) root.inert = true
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = overflow
      if (root) root.inert = false
      beforeModal.current?.focus({ preventScroll: true })
    }
  }, [])
  return createPortal(<AnimatePresence><motion.div className="modal-backdrop" initial="initial" animate="enter" exit="exit" variants={popMotion}
    onClick={event => { if (event.target === event.currentTarget) close() }}>
    <motion.div className={'modal ' + (celebration ? 'celebration-modal' : '')} role="dialog" aria-modal="true" aria-label={title} aria-labelledby={titleId} variants={popMotion} onKeyDown={event => {
      if (event.key === 'Escape') close()
      if (event.key !== 'Tab') return
      const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled)'))
      const first = controls[0]
      const last = controls.at(-1)
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
    }}>
      <button className="icon-button modal-close" aria-label="Tutup" autoFocus onClick={close}><X size={18} /></button>
      <h2 id={titleId}>{title}</h2>{children}
    </motion.div>
  </motion.div></AnimatePresence>, document.body)
}

export function SectionTitle({ title, note, children }: { title: string; note?: string; children?: ReactNode }) {
  return <div className="section-title"><div><h2>{title}</h2>{note && <p>{note}</p>}</div>{children}</div>
}

export function InlineTip({ children, danger = false }: { children: ReactNode; danger?: boolean }) {
  return <div className={'inline-tip ' + (danger ? 'tip-danger' : '')}><CircleHelp size={19} aria-hidden /><div>{children}</div></div>
}

export const SmallArrow = () => <ChevronRight size={17} aria-hidden />
