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
    // Plugin StatusBar bawaannya menumpuk WebView di bawah bilah status (overlay),
    // padahal di Android < 15 tinggi bilah status tidak dilaporkan ke CSS. Matikan
    // overlay agar konten selalu dimulai di bawah bilah jam.
    StatusBar: {
      overlaysWebView: false,
    },
    CapacitorSQLite: {
      androidIsEncryption: false,
    },
  },
};

export default config;
