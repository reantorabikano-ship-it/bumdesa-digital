import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'id.bumdesa.digital',
  appName: 'BUM Desa Digital',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
  },
  plugins: {
    // WebView Android lama: Capacitor menyuntikkan --safe-area-inset-* agar konten tidak tertutup bilah status.
    SystemBars: {
      insetsHandling: 'css',
    },
    CapacitorSQLite: {
      androidIsEncryption: false,
    },
  },
};

export default config;
