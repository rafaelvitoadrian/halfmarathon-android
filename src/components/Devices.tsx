import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core'
import { useEffect, useRef, useState } from 'react'

type Sensor = { name: string; address: string }
const bridge = registerPlugin<{
  watch: (o: { enabled?: boolean }) => Promise<{ enabled: boolean }>
  bluetooth: (o: { close?: boolean; address?: string }) => Promise<{ devices: Sensor[] }>
  addListener: (
    event: 'watchAction' | 'heart',
    cb: (event: { action?: string; bpm?: number }) => void,
  ) => Promise<PluginListenerHandle>
  share: (o: { png: string }) => Promise<void>
}>('TempoDevices')
export const sendCard = (png: string) => bridge.share({ png })
export function Devices({ command }: { command: (action: string) => void }) {
  const [watch, set] = useState(false),
    [sensors, list] = useState<Sensor[]>([]),
    [message, say] = useState('')
  const [hr, beat] = useState(0)
  const callback = useRef(command)
  callback.current = command
  const available = Capacitor.isPluginAvailable('TempoDevices')
  useEffect(() => {
    if (!available) return
    let mounted = true,
      timeout: number
    void bridge
      .watch({})
      .then((v) => {
        if (mounted) set(v.enabled)
      })
      .catch(() => {})
    const subscriptions = [
      bridge.addListener('watchAction', ({ action }) => {
        if (mounted && action) callback.current(action)
      }),
      bridge.addListener('heart', ({ bpm }) => {
        if (!mounted) return
        clearTimeout(timeout)
        beat(bpm || 0)
        say('')
        timeout = window.setTimeout(() => beat(0), 12000)
      }),
    ]
    return () => {
      mounted = false
      clearTimeout(timeout)
      for (const sub of subscriptions) void sub.then((s) => s.remove()).catch(() => {})
    }
  }, [available])
  async function connect(address?: string, close = false) {
    try {
      const res = await bridge.bluetooth({ address, close })
      if (close) {
        beat(0)
        list([])
        say('Koneksi diputus.')
        return
      }
      list(res.devices)
      say(
        address
          ? 'Menunggu detak dari sensor…'
          : res.devices.length
            ? 'Pilih sensor detak jantung.'
            : 'Pasangkan sabuk detak di Pengaturan Bluetooth terlebih dahulu.',
      )
    } catch (e) {
      say((e as Error).message)
    }
  }
  if (!available) return null
  return (
    <details className="v3">
      <summary>Galaxy Watch & sensor {hr ? hr + ' dpm' : ''}</summary>
      <label className="coach-toggle">
        <input
          type="checkbox"
          checked={watch}
          onChange={async (e) => {
            try {
              set((await bridge.watch({ enabled: e.target.checked })).enabled)
            } catch {
              say('Kontrol jam belum tersedia.')
            }
          }}
        />
        Kontrol Wear OS
      </label>
      <p>
        Pasang Tempo di jam yang dipasangkan. Tetap di tab Rekam dan aktifkan izin GPS di HP. Selesai di jam
        menghentikan rekaman untuk ditinjau dan disimpan di HP.
      </p>
      <button className="button secondary" onClick={() => connect()}>
        Pilih sensor Bluetooth
      </button>
      <small>
        Sensor profil detak jantung BLE yang sudah dipasangkan. Sampel saat berlari ikut tersimpan di jurnal.
      </small>
      {sensors.map((s) => (
        <button className="text-link" key={s.address} onClick={() => connect(s.address)}>
          {s.name} · {s.address.slice(-5)}
        </button>
      ))}
      <button className="text-link" onClick={() => connect(undefined, true)}>
        Putuskan sensor
      </button>
      <p role="status">{message}</p>
    </details>
  )
}
