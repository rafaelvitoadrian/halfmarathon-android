import { useEffect, useState, useSyncExternalStore, type RefObject } from 'react'
import { android, SkyGlass } from '../android'

const darkMode = matchMedia('(prefers-color-scheme: dark)')
let androidDark: boolean | undefined
const listeners = new Set<() => void>()
export async function connectSystemTheme() {
  const apply = ({ dark }: { dark: boolean }) => {
    if (typeof dark !== 'boolean' || androidDark === dark) return
    androidDark = dark
    listeners.forEach(sync => sync())
  }
  // One subscription per WebView, including while the app is backgrounded.
  void SkyGlass.addListener('systemThemeChange', apply).catch(() => {})
  apply(await SkyGlass.systemTheme())
}
function subscribe(sync: () => void) {
  listeners.add(sync)
  darkMode.addEventListener('change', sync)
  return () => {
    listeners.delete(sync)
    darkMode.removeEventListener('change', sync)
  }
}
export const useSystemDark = () => useSyncExternalStore(subscribe, () => androidDark ?? darkMode.matches)

// The navigation capsule stays fixed. Only the welcome lens needs scroll updates.
export function useLens(dark: boolean, lens?: RefObject<HTMLElement | null>) {
  const [active, setActive] = useState(false)
  useEffect(() => {
    const target = lens?.current ?? document.querySelector('.bottom-nav')
    if (!android || !target) return
    let frame = 0
    let disposed = false
    let previous = ''
    function update() {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        if (!target || disposed) return
        const { x, y, width, height } = target.getBoundingClientRect()
        const geometry = [x, y, width, height, innerWidth, innerHeight].map(Math.round).join(',')
        if (previous === geometry) return
        previous = geometry
        const radius = Math.min(width, height) / 2
        void SkyGlass.show({
          dark, x: (x + width / 2) / innerWidth, y: (y + height / 2) / innerHeight,
          radius: radius / innerWidth, halfWidth: (width / 2 - radius) / innerWidth,
        }).then(result => { if (!disposed) setActive(result.active) })
          .catch(() => { previous = ''; if (!disposed) setActive(false) })
      })
    }
    const observer = new ResizeObserver(update)
    observer.observe(target)
    if (lens) {
      observer.observe(document.body)
      window.addEventListener('scroll', update, { passive: true })
    }
    window.addEventListener('resize', update)
    update()
    return () => {
      disposed = true
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', update)
      void SkyGlass.hide().catch(() => {})
    }
  }, [dark, lens])
  return active
}

export function Sky({ dark }: { dark: boolean }) {
  const glass = useLens(dark)
  return <div aria-hidden="true" className="app-sky" data-glass={glass} />
}
