import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'id.tempo.halfmarathon',
  appName: 'Tempo',
  webDir: 'dist',
  backgroundColor: '#f8f7f4',
  android: {
    appendUserAgent: " TempoRun/1.9 (https://github.com/rafaelvitoadrian/halfmarathon-android)",
    backgroundColor: '#f8f7f4',
    allowMixedContent: false,
  },
  plugins: {
    SystemBars: { insetsHandling: 'css' },
  },
}

export default config
