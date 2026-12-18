/**
 * BUM Desa Digital untuk Windows (Electron).
 *
 * Kode web-nya sama persis dengan aplikasi Android (folder dist/). Yang berbeda
 * hanya "jembatan" ke sistem: data disimpan sebagai file JSON di folder data
 * aplikasi (%APPDATA%\BUM Desa Digital), file laporan disimpan lewat jendela
 * "Simpan sebagai", dan cadangan otomatis di subfolder "cadangan".
 *
 * File ini harus tetap jalan di Electron 22 (Node 16) untuk Windows 8/8.1,
 * jadi hanya memakai API yang ada di kedua versi.
 */
'use strict';

const { app, BrowserWindow, dialog, ipcMain, Menu, shell } = require('electron');
const fs = require('fs');
const path = require('path');

app.setAppUserModelId('id.bumdesa.digital');

// Satu jendela saja: dua jendela yang menulis data bersamaan bisa saling menimpa.
const adaKunci = app.requestSingleInstanceLock();
if (!adaKunci) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const w = BrowserWindow.getAllWindows()[0];
    if (w) {
      if (w.isMinimized()) w.restore();
      w.focus();
    }
  });
}

// Di installer, hasil build web ada di folder app/ di samping file ini.
// Saat dicoba langsung dari repo (npx electron electron/main.cjs), pakai dist/.
const folderApp = fs.existsSync(path.join(__dirname, 'app')) ? path.join(__dirname, 'app') : path.join(__dirname, '..', 'dist');

const folderData = () => path.join(app.getPath('userData'), 'data');
const fileData = () => path.join(folderData(), 'appdata.json');
const folderCadangan = () => path.join(app.getPath('userData'), 'cadangan');

/** Tulis aman: tulis ke file sementara, simpan salinan lama (.bak), lalu ganti nama. */
function tulisAman(target, isi) {
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const tmp = target + '.tmp';
  const fd = fs.openSync(tmp, 'w');
  try {
    fs.writeSync(fd, isi, null, 'utf8');
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  if (fs.existsSync(target)) fs.copyFileSync(target, target + '.bak');
  fs.renameSync(tmp, target);
}

function bacaJikaValid(file) {
  try {
    const isi = fs.readFileSync(file, 'utf8');
    JSON.parse(isi); // pastikan tidak rusak (mis. listrik padam saat menyimpan)
    return isi;
  } catch {
    return null;
  }
}

/** Nama file dari halaman: buang folder dan karakter yang tidak boleh di Windows. */
function namaAman(nama) {
  const n = path.basename(String(nama || 'file')).replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-').trim();
  return n || 'file';
}

ipcMain.handle('bd:muat', () => {
  const utama = fileData();
  if (!fs.existsSync(utama) && !fs.existsSync(utama + '.bak')) return null;
  return bacaJikaValid(utama) ?? bacaJikaValid(utama + '.bak');
});

ipcMain.handle('bd:simpan', (_e, json) => {
  tulisAman(fileData(), String(json));
});

ipcMain.handle('bd:hapus', () => {
  for (const f of [fileData(), fileData() + '.bak', fileData() + '.tmp']) {
    try { fs.unlinkSync(f); } catch { /* tidak ada */ }
  }
});

ipcMain.handle('bd:simpanFile', async (e, nama, data) => {
  const win = BrowserWindow.fromWebContents(e.sender);
  const ext = path.extname(namaAman(nama)).slice(1).toLowerCase();
  const jenis = { pdf: 'PDF', xlsx: 'Excel', csv: 'CSV', bumdesa: 'Cadangan BUM Desa', json: 'JSON' }[ext];
  const opsi = {
    title: 'Simpan ' + namaAman(nama),
    defaultPath: path.join(app.getPath('documents'), namaAman(nama)),
    filters: jenis ? [{ name: jenis, extensions: [ext] }, { name: 'Semua file', extensions: ['*'] }] : [],
  };
  const r = win ? await dialog.showSaveDialog(win, opsi) : await dialog.showSaveDialog(opsi);
  if (r.canceled || !r.filePath) return null;
  fs.writeFileSync(r.filePath, Buffer.from(data));
  shell.showItemInFolder(r.filePath);
  return r.filePath;
});

ipcMain.handle('bd:cadanganTulis', (_e, nama, json) => {
  const dir = folderCadangan();
  tulisAman(path.join(dir, namaAman(nama)), String(json));
  const files = fs.readdirSync(dir).filter((n) => n.endsWith('.bumdesa')).sort();
  for (const lama of files.slice(0, Math.max(0, files.length - 4))) {
    try { fs.unlinkSync(path.join(dir, lama)); } catch { /* abaikan */ }
  }
});

ipcMain.handle('bd:cadanganDaftar', () => {
  try {
    return fs.readdirSync(folderCadangan()).filter((n) => n.endsWith('.bumdesa')).sort().reverse();
  } catch {
    return [];
  }
});

ipcMain.handle('bd:cadanganBaca', (_e, nama) => fs.readFileSync(path.join(folderCadangan(), namaAman(nama)), 'utf8'));

function buatJendela() {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 380,
    minHeight: 560,
    show: false,
    title: 'BUM Desa Digital',
    icon: path.join(folderApp, 'icon.png'),
    backgroundColor: '#F2F2F7',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  win.once('ready-to-show', () => {
    win.maximize();
    win.show();
  });

  // Aplikasi offline: jangan buka halaman lain di dalam jendela. Tautan http(s) dibuka di peramban.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('file://')) {
      e.preventDefault();
      if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    }
  });

  // Tanpa bilah menu, pintasan zoom dan layar penuh dipasang manual.
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    const wc = win.webContents;
    if (input.control && (input.key === '=' || input.key === '+')) { wc.setZoomLevel(Math.min(wc.getZoomLevel() + 0.5, 4)); e.preventDefault(); }
    else if (input.control && input.key === '-') { wc.setZoomLevel(Math.max(wc.getZoomLevel() - 0.5, -3)); e.preventDefault(); }
    else if (input.control && input.key === '0') { wc.setZoomLevel(0); e.preventDefault(); }
    else if (input.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
    else if (input.control && input.shift && input.key.toLowerCase() === 'i' && !app.isPackaged) { wc.toggleDevTools(); e.preventDefault(); }
  });

  win.loadFile(path.join(folderApp, 'index.html'));
}

Menu.setApplicationMenu(null);
app.on('window-all-closed', () => app.quit());
if (adaKunci) app.whenReady().then(buatJendela);
