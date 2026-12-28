import { type PluginListenerHandle, Capacitor, registerPlugin, SystemBars, SystemBarsStyle } from '@capacitor/core'
import { App as NativeApp } from '@capacitor/app'
import { journalWriter, parseJournal } from './domain/journal'
import { type AppData } from './domain/model'
import { STORAGE_KEY, loadData } from './domain/state'

type DocumentType = 'application/gpx+xml' | 'application/json' | 'text/calendar'

const TempoJournal = registerPlugin<{
  read(): Promise<{ text?: string } | undefined>
  save(options: { text: string }): Promise<void>
  prepareExport(options: { text: string }): Promise<{ id: string }>
  exportDocument(options: { id: string; filename: string; mime: DocumentType }): Promise<{ saved: boolean }>
  importDocument(): Promise<{ text?: string } | undefined>
}>('TempoJournal')

export const android = Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android'
export const saveAndroidJournal = journalWriter(text => TempoJournal.save({ text }))
export async function exportAndroidDocument(text: string, filename: string, mime: DocumentType) {
  const { id } = await TempoJournal.prepareExport({ text })
  return TempoJournal.exportDocument({ id, filename, mime })
}
export const importAndroidDocument = async () => (await TempoJournal.importDocument()) ?? {}

export async function loadAndroidJournal(): Promise<{ data: AppData; failed: boolean; firstLaunch?: boolean }> {
  try {
    const text = (await TempoJournal.read())?.text
    if (text !== undefined) return { data: parseJournal(text), failed: false }

    const data = loadData()
    try {
      const firstLaunch = data.demo && !localStorage.getItem(STORAGE_KEY)
      if (firstLaunch) data.theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
      await saveAndroidJournal(data)
      return { data, failed: false, firstLaunch }
    } catch {
      return { data, failed: true }
    }
  } catch {
    return { data: loadData(), failed: true }
  }
}

export function androidTheme(theme: AppData['theme']) {
  void SystemBars.setStyle({ style: theme === 'dark' ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {})
}

export function attachAndroidBack() {
  return NativeApp.addListener('backButton', ({ canGoBack }) => {
    const dialogs = document.querySelectorAll('[role=dialog]')
    const current = dialogs[dialogs.length - 1]
    if (current) {
      current.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    } else if (document.querySelector('[data-back]')) {
      document.querySelector<HTMLButtonElement>('[data-back]')?.click()
    } else if (canGoBack) {
      window.history.back()
    } else {
      void NativeApp.minimizeApp()
    }
  })
}

export const SkyGlass = registerPlugin<{
  systemTheme(): Promise<{ dark: boolean }>
  addListener(name: 'systemThemeChange', callback: (event: { dark: boolean }) => void): Promise<PluginListenerHandle>
  show(options: { dark: boolean; x: number; y: number; radius: number; halfWidth: number }): Promise<{ active: boolean }>
  hide(): Promise<void>
}>('SkyGlass')
