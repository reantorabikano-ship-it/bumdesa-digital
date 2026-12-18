import { terapkanTemplate, type HasilTemplate } from '../engine/imporTemplate';
import { repostAll } from '../engine/posting';
import { dataKosong, DATA_VERSION } from '../engine/setup';
import { buatTx } from '../engine/transaksi';
import { terkunci } from '../engine/closing';
import type { AppData, Transaksi } from '../engine/types';
import { today } from '../engine/util';
import { cadanganInternal } from './files';
import { loadRaw, saveRaw } from './db';

export const app = $state<{ data: AppData; loaded: boolean; unlocked: boolean; toast: string; saving: boolean }>({
  data: dataKosong(),
  loaded: false,
  unlocked: false,
  toast: '',
  saving: false,
});

let saveTimer: ReturnType<typeof setTimeout> | null = null;

export function migrate(d: AppData): AppData {
  const base = dataKosong();
  const out = { ...base, ...d, profil: { ...base.profil, ...(d.profil ?? {}) }, tarifPiutang: { ...base.tarifPiutang, ...(d.tarifPiutang ?? {}) } };
  out.versi = DATA_VERSION;
  return out;
}

export async function load() {
  try {
    const raw = await loadRaw();
    if (raw) app.data = migrate(JSON.parse(raw));
  } catch (e) {
    console.error(e);
    toast('Gagal membaca data: ' + (e as Error).message);
  }
  app.unlocked = !app.data.pin;
  app.loaded = true;
  autoBackup();
}

export function persist() {
  if (saveTimer) clearTimeout(saveTimer);
  app.saving = true;
  saveTimer = setTimeout(async () => {
    try {
      await saveRaw(JSON.stringify($state.snapshot(app.data)));
    } catch (e) {
      toast('Gagal menyimpan: ' + (e as Error).message);
    }
    app.saving = false;
  }, 250);
}

export function toast(msg: string) {
  app.toast = msg;
  setTimeout(() => {
    if (app.toast === msg) app.toast = '';
  }, 3500);
}

export function log(aksi: string, detail: string) {
  app.data.riwayat.unshift({ waktu: new Date().toISOString(), aksi, detail });
  if (app.data.riwayat.length > 2000) app.data.riwayat.length = 2000;
}

/** Jalankan perubahan pada data, bentuk ulang jurnal, lalu simpan. Melempar error tanpa mengubah data bila gagal. */
export function mutate(fn: (d: AppData) => void, catatan?: [string, string]) {
  const snapshot = JSON.stringify($state.snapshot(app.data));
  try {
    fn(app.data);
    repostAll(app.data);
    if (catatan) log(...catatan);
    persist();
  } catch (e) {
    app.data = JSON.parse(snapshot);
    throw e;
  }
}

export function simpanTransaksi(tx: Partial<Transaksi> & Pick<Transaksi, 'jenis' | 'tanggal'>) {
  const d = app.data;
  if (terkunci(d, tx.tanggal)) throw new Error('Periode ' + tx.tanggal + ' sudah ditutup. Buka kunci di menu Akhir Periode bila perlu koreksi.');
  if (tx.tanggal < d.mulaiPembukuan) throw new Error('Tanggal sebelum mulai pembukuan (' + d.mulaiPembukuan + ').');
  if (tx.jenis === 'jual_aset' ? (tx.nominal ?? 0) < 0 : !tx.nominal || tx.nominal <= 0) throw new Error('Jumlah uang harus lebih dari 0.');
  mutate((dd) => {
    if (tx.id) {
      const i = dd.transaksi.findIndex((t) => t.id === tx.id);
      const lama = dd.transaksi[i];
      if (terkunci(dd, lama.tanggal)) throw new Error('Transaksi lama berada di periode terkunci.');
      // nomor bukti berubah bila jenis/tahun berubah
      const nomor = lama.jenis === tx.jenis && lama.tanggal.slice(0, 4) === tx.tanggal.slice(0, 4) ? lama.nomor : buatTx(dd, tx).nomor;
      dd.transaksi[i] = { ...lama, ...tx, nomor, diubah: new Date().toISOString() } as Transaksi;
      log('Ubah transaksi', `${nomor}: ${rp(lama.nominal)} → ${rp(tx.nominal!)}; ${lama.keterangan} → ${tx.keterangan}`);
    } else {
      const t = buatTx(dd, tx);
      dd.transaksi.push(t);
      log('Tambah transaksi', `${t.nomor} ${t.keterangan} ${rp(t.nominal)}`);
    }
  });
}

/** Simpan banyak transaksi sekaligus (impor Excel). Gagal satu, gagal semua. */
export function imporTransaksi(list: (Partial<Transaksi> & Pick<Transaksi, 'jenis' | 'tanggal'>)[]) {
  mutate((dd) => {
    for (const tx of [...list].sort((a, b) => a.tanggal.localeCompare(b.tanggal))) dd.transaksi.push(buatTx(dd, tx));
  }, ['Impor Excel', `${list.length} transaksi, total ${rp(list.reduce((s, t) => s + (t.nominal ?? 0), 0))}`]);
}

/** Impor template multi-sheet (barang, saldo awal, transaksi). Gagal satu, gagal semua. */
export function imporTemplate(h: HasilTemplate) {
  const total = h.transaksi.reduce((s, t) => s + (t.tx.nominal ?? 0), 0);
  mutate((dd) => terapkanTemplate(dd, h), ['Impor Excel', `${h.transaksi.length} transaksi (${rp(total)})${h.saldoAwal ? ', saldo awal' : ''}${h.barang.length ? `, ${h.barang.length} barang` : ''}`]);
}

export function batalkanTransaksi(id: string, alasan: string) {
  mutate((d) => {
    const t = d.transaksi.find((x) => x.id === id);
    if (!t) return;
    if (terkunci(d, t.tanggal)) throw new Error('Periode sudah ditutup.');
    t.batal = true;
    t.diubah = new Date().toISOString();
    log('Batalkan transaksi', `${t.nomor} ${t.keterangan} — alasan: ${alasan}`);
  });
}

const rp = (n: number) => 'Rp' + Math.round(n).toLocaleString('id-ID');

export function namaCadangan() {
  const nama = (app.data.profil.nama || 'bumdesa').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return `${nama}-${today()}.bumdesa`;
}

export function exportJSON(): string {
  return JSON.stringify({ format: 'bumdesa-digital', versi: DATA_VERSION, dibuat: new Date().toISOString(), data: $state.snapshot(app.data) });
}

export function parseBackup(text: string): AppData {
  const obj = JSON.parse(text);
  if (obj?.format === 'bumdesa-digital' && obj.data) return migrate(obj.data);
  throw new Error('File bukan cadangan BUM Desa Digital.');
}

/** Cadangan internal otomatis bila cadangan terakhir lebih dari 7 hari. */
export async function autoBackup(force = false) {
  const last = app.data.cadanganTerakhir;
  if (!app.data.siap) return;
  if (!force && last && Date.now() - Date.parse(last) < 7 * 86400000) return;
  try {
    await cadanganInternal(namaCadangan(), exportJSON());
    app.data.cadanganTerakhir = new Date().toISOString();
    persist();
  } catch (e) {
    console.warn('cadangan otomatis gagal', e);
  }
}
