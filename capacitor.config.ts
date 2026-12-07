import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'id.tempo.halfmarathon',
  appName: 'Tempo',
  webDir: 'dist',
  backgroundColor: '#f8f7f4',
  android: {
    backgroundColor: '#f8f7f4',
    allowMixedContent: false,
  },
  plugins: {
    SystemBars: { insetsHandling: 'css' },
  },
}

export default config
