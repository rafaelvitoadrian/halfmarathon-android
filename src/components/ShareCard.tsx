import { useState } from 'react'
import { android } from '../android'
import { sendCard } from './Devices'
import { clock, numberLabel, dateLabel } from '../domain/date'

type Card = { km: number; seconds: number; date: string; finisher?: string }
export function renderCard({ km, seconds, date, finisher }: Card) {
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1920
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#121315'
  ctx.fillRect(0, 0, 1080, 1920)
  ctx.lineWidth = 6
  for (let i = 0; i < 11; i++) {
    ctx.strokeStyle = 'rgba(255,101,44,' + (0.28 + i * 0.066) + ')'
    ctx.beginPath()
    ctx.ellipse(960, 1520, 520 + i * 30, 295 + i * 27, -0.58, 0, Math.PI * 2)
    ctx.stroke()
  }
  function label(text: string, y: number, size: number, color = '#fff', weight = 700) {
    ctx.fillStyle = color
    ctx.font = weight + ' ' + size + 'px sans-serif'
    ctx.fillText(text, 82, y, 916)
  }
  label('tempo', 168, 90, '#ff692e', 900)
  label(dateLabel(date, { day: 'numeric', month: 'long', year: 'numeric' }), 290, 42, '#eee', 400)
  label(finisher ? 'SERTIFIKAT FINIS' : 'LARI', 510, 48, '#ff854a')
  if (finisher) label(finisher, 630, 78)
  label(numberLabel(km, 2) + ' km', 815, 171)
  label('Durasi', 975, 46, '#bfc2ca', 400)
  label(clock(seconds, true), 1080, 102)
  label('Pace rata-rata', 1240, 46, '#bfc2ca', 400)
  label(clock(seconds / km) + ' /km', 1335, 88)
  label(finisher ? 'Half marathon · Catatan pribadi' : 'Catatan pribadi', 1810, 38)
  return canvas.toDataURL('image/png')
}
export function ShareCard(props: Card) {
  const [src, set] = useState(''),
    [error, say] = useState('')
  async function share() {
    try {
      if (android) {
        await sendCard(src.split(',')[1])
        return
      }
      const a = document.createElement('a')
      a.download = 'Tempo-' + props.date + '.png'
      a.href = src
      a.click()
    } catch {
      say('Kartu belum dapat dibagikan.')
    }
  }
  return (
    <details
      className="v3"
      onToggle={(e) => {
        if (e.currentTarget.open) set(renderCard(props))
        else set('')
      }}
    >
      <summary>{props.finisher ? 'Sertifikat finis' : 'Bagikan kartu lari'}</summary>
      {src && (
        <>
          <img className="share-card" src={src} alt="Pratinjau kartu hasil lari" />
          <small>
            Tanpa jejak GPS, catatan atau data kesehatan.{props.finisher ? ' Nama profil ditampilkan.' : ''}
          </small>
          <button className="button primary" onClick={share}>
            {android ? 'Bagikan gambar' : 'Unduh gambar'}
          </button>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </details>
  )
}
