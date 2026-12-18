/**
 * Menyiapkan folder proyek Electron untuk satu varian installer Windows.
 *
 *   node scripts/siapkan-desktop.mjs <win10|win8> <versi-electron> [versi-aplikasi]
 *
 * Hasilnya .desktop/<varian>/ berisi package.json (tanpa dependensi), main.cjs,
 * preload.cjs, dan app/ (salinan dist/). Folder itu lalu dibangun dengan
 *   npx electron-builder --win --projectDir .desktop/<varian>
 * Proyek dipisah supaya dependensi Android (Capacitor, dll.) tidak ikut masuk installer,
 * dan supaya package-lock.json aplikasi Android tidak berubah.
 */
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const [varian, versiElectron, versiArg] = process.argv.slice(2);

const VARIAN = {
  // Electron baru tidak lagi menyediakan versi 32-bit Windows. Windows 10 32-bit memakai installer win8
  // (Electron 22 juga jalan di Windows 10).
  win10: { label: 'Windows-10-11', ket: 'Windows 10 dan 11', arch: ['x64'] },
  win8: { label: 'Windows-8', ket: 'Windows 8 dan 8.1', arch: ['x64', 'ia32'] },
};

if (!VARIAN[varian] || !/^\d+\.\d+\.\d+/.test(versiElectron ?? '')) {
  console.error('Pemakaian: node scripts/siapkan-desktop.mjs <win10|win8> <versi-electron> [versi-aplikasi]');
  process.exit(1);
}
if (varian === 'win8' && Number(versiElectron.split('.')[0]) > 22) {
  console.error('Electron di atas 22 tidak jalan di Windows 8/8.1. Pakai Electron 22.');
  process.exit(1);
}
if (!existsSync(join(root, 'dist', 'index.html'))) {
  console.error('dist/ belum ada. Jalankan "npm run build" lebih dulu.');
  process.exit(1);
}

const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const versi = versiArg || pkg.version;
const { label, ket, arch } = VARIAN[varian];
const out = join(root, '.desktop', varian);

rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, 'build'), { recursive: true });
cpSync(join(root, 'dist'), join(out, 'app'), { recursive: true });
cpSync(join(root, 'electron', 'main.cjs'), join(out, 'main.cjs'));
cpSync(join(root, 'electron', 'preload.cjs'), join(out, 'preload.cjs'));
cpSync(join(root, 'public', 'icon.png'), join(out, 'build', 'icon.png'));

const proyek = {
  name: 'bumdesa-digital',
  productName: 'BUM Desa Digital',
  version: versi,
  description: `BUM Desa Digital untuk ${ket} - pembukuan BUM Desa offline sesuai Kepmendesa PDTT 136/2022`,
  author: 'BUM Desa Digital',
  main: 'main.cjs',
  build: {
    appId: 'id.bumdesa.digital',
    productName: 'BUM Desa Digital',
    copyright: 'BUM Desa Digital',
    electronVersion: versiElectron,
    directories: { output: '../../out-desktop', buildResources: 'build' },
    files: ['main.cjs', 'preload.cjs', 'app/**/*', 'package.json'],
    asar: true,
    npmRebuild: false,
    win: {
      // Bila berisi 64-bit dan 32-bit, installer memilih sendiri sesuai Windows-nya.
      target: [{ target: 'nsis', arch }],
      icon: 'build/icon.png',
      artifactName: `BUM-Desa-Digital-\${version}-${label}.\${ext}`,
    },
    nsis: {
      oneClick: false,
      perMachine: false,
      allowToChangeInstallationDirectory: true,
      createDesktopShortcut: true,
      createStartMenuShortcut: true,
      shortcutName: 'BUM Desa Digital',
      uninstallDisplayName: 'BUM Desa Digital',
      // Data pembukuan TIDAK dihapus saat aplikasi di-uninstall atau diperbarui.
      deleteAppDataOnUninstall: false,
    },
  },
};

writeFileSync(join(out, 'package.json'), JSON.stringify(proyek, null, 2) + '\n');
console.log(`Siap: ${out}  (Electron ${versiElectron}, versi ${versi}, ${ket})`);
