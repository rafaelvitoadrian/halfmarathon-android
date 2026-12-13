import { createElement, useEffect, useRef, useState } from 'react'
import { useInView } from 'framer-motion'
import type { ModelViewerElement } from '@google/model-viewer'
import { strengthCatalog, type MovementId } from '../domain/strength'

const translations = {
  front: 'Samping tubuh', back: 'Samping tubuh sebaliknya', left: 'Belakang tubuh', right: 'Depan tubuh',
  'upper-front': 'Samping dari atas', 'upper-back': 'Samping sebaliknya dari atas',
  'upper-left': 'Belakang dari atas', 'upper-right': 'Depan dari atas',
  'lower-front': 'Samping dari bawah', 'lower-back': 'Samping sebaliknya dari bawah',
  'lower-left': 'Belakang dari bawah', 'lower-right': 'Depan dari bawah',
  'interaction-prompt': 'Geser atau gunakan tombol panah untuk memutar. Cubit untuk memperbesar.',
}

export default function StrengthViewer({ exercise, reduced, playing, toggle, pause }: {
  exercise: MovementId; reduced: boolean; playing: boolean; toggle: () => void; pause: () => void
}) {
  const container = useRef<HTMLDivElement>(null)
  const model = useRef<ModelViewerElement>(null)
  const visible = useInView(container, { amount: 0.1 })
  const [registered, setRegistered] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [speed, setSpeed] = useState(1)
  const progress = useRef<HTMLInputElement>(null)
  const [foreground, setForeground] = useState(!document.hidden)
  const base = import.meta.env.BASE_URL + 'strength/' + exercise
  const name = strengthCatalog[exercise].name
  const moving = playing && !reduced

  useEffect(() => {
    let cancelled = false
    // Paint the local poster and modal before starting the WebGL module.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        void import('@google/model-viewer').then(() => {
          if (!cancelled) setRegistered(true)
        }).catch(() => { if (!cancelled) setFailed(true) })
      })
    })
    const onVisibility = () => setForeground(!document.hidden)
    document.addEventListener('visibilitychange', onVisibility)
    return () => { cancelled = true; cancelAnimationFrame(frame); document.removeEventListener('visibilitychange', onVisibility) }
  }, [attempt])

  useEffect(() => {
    const viewer = model.current
    if (!viewer) return
    const onLoad = () => {
      // Initialize the clip before seeking a paused, reduced-motion model.
      viewer.play()
      viewer.pause()
      viewer.currentTime = reduced ? viewer.duration / 2 : 0
      if (progress.current) progress.current.value = reduced ? '50' : '0'
      setLoaded(true)
    }
    const onError = () => { setFailed(true); setLoaded(false) }
    viewer.addEventListener('load', onLoad)
    viewer.addEventListener('error', onError)
    if (viewer.loaded) onLoad()
    const timeout = window.setTimeout(() => { if (!viewer.loaded) onError() }, 30000)
    return () => {
      clearTimeout(timeout)
      viewer.pause()
      viewer.removeEventListener('load', onLoad)
      viewer.removeEventListener('error', onError)
    }
  }, [registered, attempt, reduced])

  useEffect(() => {
    const viewer = model.current
    if (!viewer || !loaded) return
    viewer.timeScale = speed
    if (moving && visible && foreground) viewer.play()
    else viewer.pause()
  }, [loaded, moving, visible, foreground, speed])

  useEffect(() => {
    if (!loaded || !moving || !visible || !foreground) return
    const timer = window.setInterval(() => {
      const viewer = model.current
      if (viewer?.duration && progress.current) progress.current.value = String(Math.round(viewer.currentTime / viewer.duration * 100))
    }, 150)
    return () => clearInterval(timer)
  }, [loaded, moving, visible, foreground])

  function camera(angle: number) {
    if (!model.current) return
    model.current.cameraOrbit = `${angle}deg 75deg 125%`
    model.current.fieldOfView = '30deg'
    model.current.jumpCameraToGoal()
  }

  function seek(value: number) {
    pause()
    if (model.current) {
      model.current.pause()
      model.current.currentTime = model.current.duration * value / 100
    }
  }

  return <div className="strength-visual" ref={container}>
    <div className="strength-stage" aria-busy={!loaded && !failed}>
      {failed ? <img className="strength-figure" src={base + '.webp'} width={560} height={420} alt={'Posisi ' + name} />
        : registered && createElement('model-viewer', {
          key: attempt, ref: model, src: base + '.glb' + (attempt ? '?retry=' + attempt : ''), alt: 'Peragaan 360° ' + name,
          'camera-controls': true, 'disable-pan': true, 'disable-tap': true,
          'touch-action': 'pan-y', 'interaction-prompt': 'none', a11y: translations,
          'camera-orbit': '20deg 75deg 125%', 'min-camera-orbit': 'auto 10deg 45%',
          'max-camera-orbit': 'auto 160deg 170%', 'shadow-intensity': '0.6',
          'environment-image': 'neutral', exposure: '1', loading: 'eager',
          'interpolation-decay': reduced ? 0 : 50,
        })}
      {!loaded && !failed && <div className="strength-loading" role="status">
        <img src={base + '.webp'} width={560} height={420} alt="" />
        <span>Menyiapkan gerakan 3D…</span>
      </div>}
    </div>
    {failed ? <div role="status"><p>Model 3D gagal dibuka. Petunjuk gerakan tetap tersedia.</p>
      <button className="button secondary" onClick={() => { setFailed(false); setLoaded(false); setAttempt(value => value + 1) }}>Coba lagi</button>
    </div> : <>
      <p className="strength-hint">Geser ke samping untuk memutar 360°. Cubit untuk memperbesar.</p>
      <div className="strength-controls" role="group" aria-label="Sudut pandang">
        <button className="button secondary small" disabled={!loaded} onClick={() => camera(90)}>Depan</button>
        <button className="button secondary small" disabled={!loaded} onClick={() => camera(0)}>Samping</button>
        <button className="button secondary small" disabled={!loaded} onClick={() => camera(-90)}>Belakang</button>
        <button className="button secondary small" disabled={!loaded} onClick={() => camera(20)}>Atur ulang</button>
      </div>
      <div className="strength-controls">
        {!reduced && <button className="button secondary" disabled={!loaded} onClick={toggle}>{moving ? 'Jeda animasi' : 'Putar animasi'}</button>}
        {!reduced && <label className="strength-speed">Kecepatan<select value={speed} disabled={!loaded} onChange={event => setSpeed(Number(event.target.value))}>
          <option value={0.5}>0,5×</option><option value={1}>1×</option><option value={1.5}>1,5×</option>
        </select></label>}
      </div>
      <label className="strength-position">Lihat tahap gerakan
        <input type="range" min={0} max={100} ref={progress} defaultValue={0} disabled={!loaded} onChange={event => seek(Number(event.target.value))} />
      </label>
      {reduced && <small>Animasi otomatis mati. Putar model atau geser tahap gerakan untuk mempelajari posisi tubuh.</small>}
    </>}
  </div>
}
