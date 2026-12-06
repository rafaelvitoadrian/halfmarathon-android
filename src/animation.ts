import type { Transition, Variants } from 'framer-motion'

export const duration = { press: 0.15, theme: 0.2, page: 0.25, reveal: 0.36, charge: 0.38, celebration: 1.5, stagger: 0.06 }
export const easing = [0.22, 1, 0.36, 1] as const
export const quick: Transition = { duration: duration.page, ease: easing }
export const buttonMotion = { whileTap: { scale: 0.97 }, transition: { duration: duration.press } }
export const pageMotion: Variants = { initial: { opacity: 0, y: 8 }, enter: { opacity: 1, y: 0, transition: quick }, exit: { opacity: 0, y: -5, transition: quick } }
export const stepsMotion: Variants = {
  initial: (direction: number) => ({ opacity: 0, x: direction * 20 }),
  enter: { opacity: 1, x: 0, transition: quick },
  exit: (direction: number) => ({ opacity: 0, x: -direction * 20, transition: quick }),
}
export const staggerMotion: Variants = { initial: {}, enter: { transition: { staggerChildren: duration.stagger } } }
export const cardMotion: Variants = { initial: { opacity: 0, y: 16 }, enter: { opacity: 1, y: 0, transition: { duration: duration.reveal, ease: easing } } }
export const popMotion: Variants = { initial: { opacity: 0, scale: 0.92 }, enter: { opacity: 1, scale: 1, transition: quick }, exit: { opacity: 0, scale: 0.96, transition: quick } }
export const accordionMotion: Variants = {
  initial: { opacity: 0, scaleY: 0.96 },
  enter: { opacity: 1, scaleY: 1, transition: quick },
  exit: { opacity: 0, scaleY: 0.96, transition: quick },
}
export const completionMotion: Variants = { initial: { scale: 1 }, enter: { scale: [1, 1.035, 1], transition: { duration: duration.charge } } }
export const onboardingDelay = duration.celebration * 1000
export const navSpring: Transition = { type: 'spring', duration: duration.reveal, bounce: 0.24 }
export const checkMotion = { initial: { pathLength: 0, opacity: 0 }, animate: { pathLength: 1, opacity: 1 }, transition: quick }
export const confettiOptions = { ticks: 82, colors: ['#ed5b43', '#ff8c63', '#ffc565', '#f9eadf'], disableForReducedMotion: true }


export const cssMotion = `
  :root {
    --interact-time: ${duration.press}s;
    --theme-time: ${duration.theme}s;
    --celebration-time: ${duration.celebration}s;
    --chart-time: ${duration.charge}s;
    --motion-easing: cubic-bezier(${easing.join(',')});
    --pulse-time: 2.8s;
    --runner-time: 2.5s;
    --shimmer-time: 1.15s;
    --orbit-time: 7s;
  }
@keyframes grow-bar { from { transform: scaleY(0); } to { transform: scaleY(1); } }
@keyframes breathe { 50% { transform: scale(1.065); opacity: .8; } }
@keyframes shimmer { from { transform: translateX(-100%); } to { transform: translateX(100%); } }
@keyframes running { 50% { transform: translateY(-3px) rotate(-2deg); } }
@keyframes shine { 0% { opacity: 0; transform: scale(.5) rotate(-18deg); } 37% { opacity: 1; transform: scale(1.3) rotate(11deg); } 100% { opacity: 1; transform: scale(1) rotate(0); } }
@keyframes orbit { to { transform: translate(-42px, 21px) scale(1.22); opacity: .65; } }
`

export const strengthDemoMotion: Transition = {
  duration: 3.2,
  times: [0, 0.55, 1],
  ease: 'easeInOut',
  repeat: Infinity,
}
