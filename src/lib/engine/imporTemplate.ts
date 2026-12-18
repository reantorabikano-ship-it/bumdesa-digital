/**
 * Template Excel untuk memindahkan pembukuan lama sekaligus.
 * Satu file berisi beberapa sheet: BUKU KAS, SALDO AWAL, PIUTANG & UTANG, ASET TETAP, BARANG & STOK.
 * Semua sheet opsional; yang kosong dilewati.
 */
import { AKUN_ASET } from './aset';
import { terkunci } from './closing';
import { buatTx } from './transaksi';
import { inputKosong, simpanSaldoAwal, type InputSaldoAwal } from './saldoAwal';
import { simpanAturan, tambahRekening, tambahUnit } from './setup';
import { KATALOG_USAHA } from './catalog';
import type { AppData, AturanADART, Barang, JenisAset, Kategori, Profil, TempatUang, Transaksi, TujuanPos, Unit } from './types';
import { PUSAT } from './types';
import { dayBefore, parseRupiah, uid } from './util';
import { parseTanggal as parseTanggalDasar } from './impor';

type Sel = string | number | boolean | Date | null | undefined;
export interface Sheet { sheet: string; data: Sel[][] }

export const SHEET = {
  profil: 'PROFIL',
  unit: 'UNIT USAHA',
  rekening: 'KAS & REKENING',
  aturan: 'ATURAN AD-ART',
  kas: 'BUKU KAS',
  saldo: 'SALDO AWAL',
  piutang: 'PIUTANG & UTANG',
  aset: 'ASET TETAP',
  barang: 'BARANG & STOK',
  daftar: 'DAFTAR',
  petunjuk: 'PETUNJUK',
} as const;

export const KOLOM = {
  profil: ['Isian', 'Nilai'],
  unit: ['Nama unit', 'Jenis usaha', 'Cara catat stok'],
  rekening: ['Nama', 'Jenis', 'No. rekening', 'Dipegang unit'],
  aturanPos: ['Nama pos', 'Tujuan', 'Persen'],
  kas: ['Tanggal', 'Uraian', 'Penerimaan', 'Pengeluaran', 'Kategori', 'Unit', 'Kas', 'Pihak'],
  saldo: ['Pos', 'Kas / Unit', 'Nilai'],
  piutang: ['Jenis', 'Nama pihak', 'Unit', 'Jumlah', 'Jatuh tempo', 'Jangka panjang'],
  aset: ['Nama aset', 'Jenis aset', 'Unit', 'Tanggal beli', 'Harga beli', 'Akumulasi penyusutan', 'Masa manfaat (tahun)'],
  barang: ['Unit', 'Nama barang', 'Satuan', 'Harga jual', 'Stok awal', 'Harga beli per satuan'],
} as const;

/** Nama lain kolom yang diterima, supaya kolom dari buku kas lama bisa ditempel apa adanya. */
const ALIAS: Record<string, string[]> = {
  tanggal: ['tgl', 'tanggal transaksi', 'date'],
  uraian: ['keterangan', 'uraian transaksi', 'deskripsi', 'catatan'],
  penerimaan: ['masuk', 'uang masuk', 'debet', 'debit', 'pemasukan', 'penerimaan kas'],
  pengeluaran: ['keluar', 'uang keluar', 'kredit', 'pengeluaran kas'],
  kategori: ['akun', 'jenis transaksi'],
  kas: ['tempat uang', 'rekening', 'kas/bank', 'kas / bank'],
  pihak: ['nama', 'pelanggan', 'pemasok', 'nama pihak'],
  'nama pihak': ['pihak', 'nama', 'pelanggan / pemasok'],
  jumlah: ['nilai', 'sisa', 'saldo'],
  'harga beli': ['harga perolehan', 'harga'],
  'akumulasi penyusutan': ['akumulasi', 'penyusutan'],
  'masa manfaat (tahun)': ['masa manfaat', 'umur'],
  'stok awal': ['jumlah', 'qty', 'stok'],
  'harga beli per satuan': ['harga beli', 'harga pokok', 'modal'],
  nilai: ['jumlah', 'saldo'],
};

export const norm = (s: Sel) => String(s ?? '').trim().toLowerCase().replace(/\(.*?\)/g, '').replace(/\s+/g, ' ').trim();
const kosong = (r: Sel[]) => r.every((c) => c === null || c === undefined || String(c).trim() === '');

const BULAN_ID = ['jan', 'feb', 'mar', 'apr', 'mei', 'jun', 'jul', 'agu', 'sep', 'okt', 'nov', 'des'];
/** Tanggal: format Excel, dd/mm/yyyy, yyyy-mm-dd, atau "5 Des 2026". */
export function parseTanggal(v: Sel): string | null {
  const a = parseTanggalDasar(v);
  if (a) return a;
  const m = String(v ?? '').trim().toLowerCase().match(/^(\d{1,2})\s+([a-z]+)\.?\s+(\d{4})$/);
  if (!m) return null;
  const bi = BULAN_ID.findIndex((b) => m[2].startsWith(b) || (b === 'agu' && m[2].startsWith('aug')) || (b === 'mei' && m[2] === 'may') || (b === 'okt' && m[2].startsWith('oct')) || (b === 'des' && m[2].startsWith('dec')));
  return bi < 0 ? null : parseTanggalDasar(`${m[3]}-${bi + 1}-${m[1]}`);
}

function cariNama<T extends { nama: string }>(list: T[], v: Sel): T | undefined {
  const n = norm(v);
  if (!n) return undefined;
  return list.find((x) => norm(x.nama) === n) ?? list.find((x) => norm(x.nama).startsWith(n)) ?? list.find((x) => n.startsWith(norm(x.nama)));
}

/** Cari baris judul (dalam 10 baris pertama) lalu petakan kolom. */
function petakan(rows: Sel[][], kolom: readonly string[], wajib: string[]) {
  for (let h = 0; h < Math.min(10, rows.length); h++) {
    const head = rows[h].map(norm);
    const idx: Record<string, number> = {};
    for (const k of kolom) {
      const kk = norm(k);
      let i = head.indexOf(kk);
      if (i < 0) for (const a of ALIAS[kk] ?? []) { i = head.indexOf(a); if (i >= 0) break; }
      idx[k] = i;
    }
    if (wajib.every((w) => idx[w] >= 0)) return { idx, mulai: h + 1 };
  }
  return null;
}

// ---------------------------------------------------------------- tebak kategori

const ATURAN: [RegExp, string][] = [
  // uang masuk
  [/penyertaan|modal desa|dana desa|\bpmd\b|apbdes/, 'm-modal-desa'],
  [/modal masyarakat|saham warga|setoran modal/, 'm-modal-masy'],
  [/hibah|donasi|bantuan|sumbangan dari/, 'm-donasi'],
  [/bunga bank|jasa giro|bunga tabungan/, 'm-bunga'],
  [/pinjaman bank|kredit bank|\bkur\b/, 'm-pinjaman'],
  [/pinjaman/, 'm-pinjaman-lain'],
  [/pelunasan (piutang|kasbon|bon)|bayar (piutang|kasbon|bon)|cicilan (dari )?pelanggan|terima piutang/, 'm-piutang'],
  [/jual|penjualan|pendapatan|omzet|omset|iuran|tiket|retribusi|parkir|rekening air|pemakaian air|honor tampil|setoran (harian|kasir)/, 'm-pendapatan'],
  [/lain-lain|lainnya|barang bekas|kardus/, 'm-lain'],
  // uang keluar
  [/upah|buruh|harian|tukang|pekerja/, 'k-gaji-ops'],
  [/gaji|honor|insentif|tunjangan|thr/, 'k-gaji-adum'],
  [/listrik|\bpln\b|token/, 'k-listrik'],
  [/internet|pulsa|wifi|wi-fi|telepon|kuota|indihome/, 'k-internet'],
  [/\batk\b|kertas|fotokopi|foto kopi|fotocopy|tinta|alat tulis|print|map plastik/, 'k-atk'],
  [/konsumsi|makan|snack|minum|rapat|jamuan/, 'k-konsumsi'],
  [/perbaikan|servis|service|pemeliharaan|bengkel|reparasi|ganti oli/, 'k-pemeliharaan'],
  [/sewa/, 'k-sewa'],
  [/kebersihan|keamanan|sampah|satpam|ronda/, 'k-kebersihan'],
  [/perjalanan dinas|sppd|dinas luar|uang saku/, 'k-perjalanan'],
  [/bbm|bensin|solar|pertalite|pertamax|transport|ongkos|ojek|angkut/, 'k-transport'],
  [/iklan|promosi|spanduk|banner|brosur|label|stiker|baliho/, 'k-promosi'],
  [/santunan|duka|sosial|sumbangan/, 'k-sosial'],
  [/admin bank|biaya admin|administrasi bank|potongan bank/, 'k-admin-bank'],
  [/pajak|\bpph\b|\bppn\b|\bpbb\b/, 'k-pajak'],
  [/bagi hasil|\bpades\b|setor (ke )?desa/, 'k-bagi-hasil'],
  [/bayar utang|pelunasan utang|bayar hutang|cicil pemasok/, 'k-utang'],
  [/bahan baku|beli bahan|nira|tepung|kemasan/, 'k-beli-bahan'],
  [/kulakan|beli barang|belanja barang|beli stok|beli dagangan|grosir|belanja dagangan/, 'k-beli-dagang'],
  [/materai|meterai|amplop|kantor/, 'k-adum-lain'],
];

const kataKunci = (s: string) => norm(s).split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !/^\d+$/.test(w));

/** Belajar dari transaksi yang sudah ada: kata di keterangan → kategori yang dipakai. */
export function buatPenebak(d: AppData) {
  const belajar = new Map<string, Map<string, number>>();
  for (const t of d.transaksi) {
    if (t.batal || !t.kategoriId || (t.jenis !== 'masuk' && t.jenis !== 'keluar')) continue;
    for (const w of new Set(kataKunci(t.keterangan))) {
      const key = t.jenis + ':' + w;
      const m = belajar.get(key) ?? new Map<string, number>();
      m.set(t.kategoriId, (m.get(t.kategoriId) ?? 0) + 1);
      belajar.set(key, m);
    }
  }
  return (uraian: string, arah: 'masuk' | 'keluar', boleh: Kategori[]): Kategori | undefined => {
    const ok = new Set(boleh.map((k) => k.id));
    const skor = new Map<string, number>();
    for (const w of new Set(kataKunci(uraian))) for (const [id, n] of belajar.get(arah + ':' + w) ?? []) if (ok.has(id)) skor.set(id, (skor.get(id) ?? 0) + n);
    const terbaik = [...skor].sort((a, b) => b[1] - a[1])[0];
    if (terbaik && terbaik[1] >= 2) return boleh.find((k) => k.id === terbaik[0]);
    const u = norm(uraian);
    for (const [re, id] of ATURAN) if (id.startsWith(arah === 'masuk' ? 'm-' : 'k-') && re.test(u) && ok.has(id)) return boleh.find((k) => k.id === id);
    // kategori buatan pengguna: cocokkan namanya
    return boleh.find((k) => !k.bawaan && kataKunci(k.nama).some((w) => u.includes(w)));
  };
}

// ---------------------------------------------------------------- baca file

export interface Masalah { sheet: string; baris: number; pesan: string }
export type DrafTx = Partial<Transaksi> & Pick<Transaksi, 'jenis' | 'tanggal' | 'nominal'>;
/** Perubahan data dasar dari sheet PROFIL, UNIT USAHA, KAS & REKENING, ATURAN AD-ART. */
export interface SetupImpor {
  profil: Partial<Profil>;
  mulai?: string;
  unitBaru: { id: string; nama: string; katalog?: string; sifat?: 'dagang' | 'jasa' | 'produksi'; modeStok: Unit['modeStok'] }[];
  unitUbah: { id: string; modeStok: Unit['modeStok'] }[];
  kasBaru: { id: string; nama: string; jenis: TempatUang['jenis']; noRekening?: string; unitId: string }[];
  kasUbah: { id: string; noRekening: string }[];
  aturan?: AturanADART;
}
export interface HasilTemplate {
  setup: SetupImpor;
  transaksi: { sheet: string; baris: number; tx: DrafTx; tebak?: boolean }[];
  saldoAwal: InputSaldoAwal | null;
  barang: Omit<Barang, 'id' | 'aktif'>[];
  masalah: Masalah[];
}

/** Kategori yang boleh diimpor untuk sebuah unit: yang tidak butuh rincian, atau beli/jual stok di unit mode opname. */
export function kategoriBolehImpor(k: Kategori, unit: Unit): boolean {
  if (!k.aktif) return false;
  if (k.khusus === 'jual_stok' || k.khusus === 'beli_stok') return unit.modeStok === 'opname' && (!k.untukSifat || k.untukSifat.includes(unit.sifat as never));
  if (k.untukSifat && !k.untukSifat.includes(unit.sifat as never)) return false;
  return !k.khusus || ['pelunasan_piutang', 'bayar_utang', 'setor_bagi_hasil'].includes(k.khusus);
}

export const pilihanAset = () => Object.entries(AKUN_ASET).map(([k, v]) => ({ jenis: k as JenisAset, label: v.label, masa: v.masaTahun }));

/** Akumulasi penyusutan garis lurus dari tanggal beli sampai tanggal tertentu. */
export function akumulasiSampai(jenis: JenisAset, tanggalBeli: string, harga: number, sampai: string, masaBulan?: number) {
  const m = AKUN_ASET[jenis];
  const masa = masaBulan ?? m.masaTahun * 12;
  if (!m.akumulasi || !masa) return 0;
  const bln = Math.max(0, (Number(sampai.slice(0, 4)) - Number(tanggalBeli.slice(0, 4))) * 12 + Number(sampai.slice(5, 7)) - Number(tanggalBeli.slice(5, 7)));
  return Math.min(harga, Math.round((harga / masa) * bln));
}

/** Label baris di sheet SALDO AWAL, dibuat dari data BUM Desa ini. */
export function barisSaldoAwal(d: AppData) {
  const out: { label: string; kind: 'kas' | 'stok' | 'modalDesa' | 'modalMasyarakat' | 'donasi'; id?: string; unitId?: string; akun?: string }[] = [];
  for (const k of d.tempatUang.filter((x) => x.aktif)) out.push({ label: `Uang di ${k.nama}`, kind: 'kas', id: k.id });
  for (const u of d.unit.filter((x) => x.aktif)) {
    if (u.sifat === 'dagang') out.push({ label: `Persediaan barang dagangan · ${u.nama}`, kind: 'stok', unitId: u.id, akun: '1.1.05.01' });
    if (u.sifat === 'produksi') {
      out.push({ label: `Persediaan bahan baku · ${u.nama}`, kind: 'stok', unitId: u.id, akun: '1.1.05.02' });
      out.push({ label: `Persediaan barang jadi · ${u.nama}`, kind: 'stok', unitId: u.id, akun: '1.1.05.04' });
    }
  }
  out.push({ label: 'Penyertaan modal desa (total s.d. tanggal mulai)', kind: 'modalDesa' });
  out.push({ label: 'Penyertaan modal masyarakat', kind: 'modalMasyarakat' });
  out.push({ label: 'Hibah / donasi yang diterima', kind: 'donasi' });
  return out;
}

/** Pilihan kolom Pos di sheet SALDO AWAL (format 3 kolom: Pos | Kas / Unit | Nilai). */
export const POS_SA = [
  { label: 'Uang di kas/rekening', kind: 'kas' as const },
  { label: 'Persediaan barang dagangan', kind: 'stok' as const, akun: '1.1.05.01' },
  { label: 'Persediaan bahan baku', kind: 'stok' as const, akun: '1.1.05.02' },
  { label: 'Persediaan barang jadi', kind: 'stok' as const, akun: '1.1.05.04' },
  { label: 'Penyertaan modal desa', kind: 'modalDesa' as const },
  { label: 'Penyertaan modal masyarakat', kind: 'modalMasyarakat' as const },
  { label: 'Hibah / donasi', kind: 'donasi' as const },
];

/** Baris isian SALDO AWAL untuk template (3 kolom), dibuat dari data BUM Desa ini. */
export function barisSaldoAwal3(d: AppData): [string, string][] {
  const out: [string, string][] = [];
  for (const k of d.tempatUang.filter((x) => x.aktif)) out.push(['Uang di kas/rekening', k.nama]);
  for (const u of d.unit.filter((x) => x.aktif)) {
    if (u.sifat === 'dagang') out.push(['Persediaan barang dagangan', u.nama]);
    if (u.sifat === 'produksi') { out.push(['Persediaan bahan baku', u.nama]); out.push(['Persediaan barang jadi', u.nama]); }
  }
  out.push(['Penyertaan modal desa', ''], ['Penyertaan modal masyarakat', ''], ['Hibah / donasi', '']);
  return out;
}

/** Angka uang: sel angka, atau teks "1.750.000" / "Rp 1.750.000,00". */
const uang = (v: Sel) => (typeof v === 'number' ? Math.round(v) : parseRupiah(String(v ?? '').replace(/,\d{1,2}\s*$/, '')));
const ya = (v: Sel) => /^(y|ya|iya|yes|1|true|panjang)/.test(norm(v));

const setupKosong = (): SetupImpor => ({ profil: {}, unitBaru: [], unitUbah: [], kasBaru: [], kasUbah: [] });
export const adaSetup = (s: SetupImpor) => Object.keys(s.profil).length > 0 || !!s.mulai || s.unitBaru.length > 0 || s.unitUbah.length > 0 || s.kasBaru.length > 0 || s.kasUbah.length > 0 || !!s.aturan;

export const PROFIL_BARIS: [keyof Profil | 'mulai', string][] = [
  ['nama', 'Nama BUM Desa'], ['desa', 'Desa'], ['kecamatan', 'Kecamatan'], ['kabupaten', 'Kabupaten'], ['alamat', 'Alamat kantor'],
  ['nomorPerdes', 'No. Perdes pendirian'], ['direktur', 'Direktur'], ['bendahara', 'Bendahara'], ['pengawas', 'Pengawas'], ['mulai', 'Mulai pembukuan di aplikasi'],
];
export const JENIS_UNIT_LAIN: { nama: string; sifat: 'dagang' | 'jasa' | 'produksi' }[] = [
  { nama: 'Dagang lainnya', sifat: 'dagang' }, { nama: 'Jasa lainnya', sifat: 'jasa' }, { nama: 'Produksi lainnya', sifat: 'produksi' },
];
export const pilihanJenisUnit = () => [...KATALOG_USAHA.map((k) => k.nama), ...JENIS_UNIT_LAIN.map((j) => j.nama)];
export const STOK_LABEL: Record<Unit['modeStok'], string> = { opname: 'Stok opname', barang: 'Per barang' };
export const JENIS_KAS_LABEL: Record<TempatUang['jenis'], string> = { tunai: 'Kas tunai', bank: 'Rekening bank', kecil: 'Kas kecil' };
export const TUJUAN_LABEL: Record<TujuanPos, string> = {
  desa: 'Bagi hasil Desa (PADes)', masyarakat: 'Bagi hasil Masyarakat', dicadangkan: 'Laba dicadangkan', tidak_dicadangkan: 'Laba tidak dicadangkan', lain: 'Pos lain',
};
export const FREKUENSI_LABEL: Record<AturanADART['frekuensi'], string> = { tahunan: 'Setiap tahun', semester: 'Setiap semester', bulanan: 'Setiap bulan' };
export const ATURAN_BARIS = ['Nomor AD/ART', 'Berlaku mulai', 'Laba dibagi', 'Tutup rugi tahun lalu dulu'] as const;

function bacaSetup(d: AppData, cari: (n: string) => Sheet | undefined, hasil: HasilTemplate) {
  const st = hasil.setup;
  const salah = (sheet: string, baris: number, pesan: string) => hasil.masalah.push({ sheet, baris, pesan });

  // ---------- PROFIL: baris "Isian | Nilai"; yang kosong tidak mengubah apa pun
  const pf = cari(SHEET.profil);
  if (pf) pf.data.forEach((r, i) => {
    const label = norm(r[0]);
    const k = PROFIL_BARIS.find(([, l]) => norm(l) === label)?.[0];
    if (!k) return;
    const v = r[1];
    if (k === 'mulai') {
      if (!String(v ?? '').trim()) return;
      const t = parseTanggal(v);
      if (!t) return salah(pf.sheet, i + 1, 'Tanggal mulai pembukuan tidak terbaca');
      if (t === d.mulaiPembukuan) return;
      if (d.transaksi.some((x) => !x.batal && x.jenis !== 'saldo_awal')) return salah(pf.sheet, i + 1, 'Tanggal mulai tidak bisa diubah karena sudah ada transaksi. Baris ini diabaikan');
      st.mulai = t;
      return;
    }
    const s = String(v ?? '').trim();
    if (s && s !== d.profil[k]) (st.profil as Record<string, string>)[k] = s;
  });

  // ---------- UNIT USAHA
  const un = cari(SHEET.unit);
  if (un && un.data.length) {
    const p = petakan(un.data, KOLOM.unit, ['Nama unit']);
    if (!p) salah(un.sheet, 1, 'Kolom Nama unit tidak ditemukan');
    else un.data.slice(p.mulai).forEach((r, i) => {
      const baris = p.mulai + i + 1;
      if (kosong(r)) return;
      const g = (k: string) => (p.idx[k] >= 0 ? r[p.idx[k]] : null);
      const nama = String(g('Nama unit') ?? '').trim();
      if (!nama) return salah(un.sheet, baris, 'Nama unit kosong');
      const sv = norm(g('Cara catat stok'));
      const modeStok: Unit['modeStok'] | undefined = !sv ? undefined : sv.startsWith('per') || sv.includes('barang') ? 'barang' : 'opname';
      const ada = d.unit.find((u) => norm(u.nama) === norm(nama));
      if (ada) {
        if (modeStok && modeStok !== ada.modeStok && (ada.sifat === 'dagang' || ada.sifat === 'produksi')) {
          if (d.transaksi.some((t) => t.unitId === ada.id && t.jenis !== 'saldo_awal')) salah(un.sheet, baris, `Cara catat stok ${ada.nama} tidak diubah karena unit ini sudah punya transaksi`);
          else st.unitUbah.push({ id: ada.id, modeStok });
        }
        return;
      }
      const jv = norm(g('Jenis usaha'));
      const kat = KATALOG_USAHA.find((k) => norm(k.nama) === jv);
      const lain = JENIS_UNIT_LAIN.find((j) => norm(j.nama) === jv) ?? (jv.startsWith('dagang') ? JENIS_UNIT_LAIN[0] : jv.startsWith('produksi') ? JENIS_UNIT_LAIN[2] : jv.startsWith('jasa') ? JENIS_UNIT_LAIN[1] : undefined);
      if (!kat && !lain) return salah(un.sheet, baris, jv ? `Jenis usaha "${g('Jenis usaha')}" tidak dikenal. Pilih dari daftar` : 'Isi Jenis usaha');
      if (st.unitBaru.some((u) => norm(u.nama) === norm(nama))) return salah(un.sheet, baris, `Unit "${nama}" ditulis dua kali`);
      st.unitBaru.push({ id: uid(), nama, katalog: kat?.key, sifat: kat ? undefined : lain!.sifat, modeStok: modeStok ?? 'opname' });
    });
  }

  // ---------- KAS & REKENING
  const rk = cari(SHEET.rekening);
  if (rk && rk.data.length) {
    const p = petakan(rk.data, KOLOM.rekening, ['Nama']);
    if (!p) salah(rk.sheet, 1, 'Kolom Nama tidak ditemukan');
    else rk.data.slice(p.mulai).forEach((r, i) => {
      const baris = p.mulai + i + 1;
      if (kosong(r)) return;
      const g = (k: string) => (p.idx[k] >= 0 ? r[p.idx[k]] : null);
      const nama = String(g('Nama') ?? '').trim();
      if (!nama) return salah(rk.sheet, baris, 'Nama kas/rekening kosong');
      if (/^[\d.,\s]+$/.test(nama)) return salah(rk.sheet, baris, 'Nama berisi angka saja. Isi nama tempat uang; saldonya di sheet SALDO AWAL');
      const no = String(g('No. rekening') ?? '').trim();
      const ada = d.tempatUang.find((k) => norm(k.nama) === norm(nama));
      if (ada) { if (no && no !== (ada.noRekening ?? '')) st.kasUbah.push({ id: ada.id, noRekening: no }); return; }
      const jv = norm(g('Jenis'));
      const jenis: TempatUang['jenis'] = jv.includes('kecil') ? 'kecil' : jv.includes('tunai') ? 'tunai' : 'bank';
      const uv = g('Dipegang unit');
      let unitId = 'pusat';
      if (String(uv ?? '').trim()) {
        const u = d.unit.find((x) => norm(x.nama) === norm(uv)) ?? st.unitBaru.find((x) => norm(x.nama) === norm(uv));
        if (!u) return salah(rk.sheet, baris, `Unit "${uv}" tidak ditemukan`);
        unitId = u.id;
      }
      if (st.kasBaru.some((k) => norm(k.nama) === norm(nama))) return salah(rk.sheet, baris, `"${nama}" ditulis dua kali`);
      st.kasBaru.push({ id: uid(), nama, jenis, noRekening: no || undefined, unitId });
    });
  }

  // ---------- ATURAN AD-ART: baris isian di atas, lalu tabel pos
  const at = cari(SHEET.aturan);
  if (at && at.data.length) {
    const nilai = (label: string) => at.data.find((r) => norm(r[0]) === norm(label))?.[1];
    const p = petakan(at.data, KOLOM.aturanPos, ['Nama pos', 'Persen']);
    if (p) {
      const pos: AturanADART['pos'] = [];
      at.data.slice(p.mulai).forEach((r, i) => {
        const baris = p.mulai + i + 1;
        if (kosong(r)) return;
        const g = (k: string) => (p.idx[k] >= 0 ? r[p.idx[k]] : null);
        const nama = String(g('Nama pos') ?? '').trim();
        const persen = Number(String(g('Persen') ?? '').replace('%', '').replace(',', '.')) || 0;
        if (!nama && !persen) return;
        if (!nama) return salah(at.sheet, baris, 'Nama pos kosong');
        const tv = norm(g('Tujuan'));
        const tujuan = (Object.entries(TUJUAN_LABEL).find(([, l]) => norm(l) === tv || (tv && norm(l).startsWith(tv)))?.[0] ?? 'lain') as TujuanPos;
        pos.push({ id: uid(), nama, persen: persen <= 1 && persen > 0 && String(g('Persen')).includes('.') && !String(g('Persen')).includes('%') ? persen * 100 : persen, tujuan });
      });
      const total = pos.reduce((s, x) => s + x.persen, 0);
      if (total > 0) {
        if (Math.abs(total - 100) > 0.001) salah(at.sheet, p.mulai, `Total persen pembagian laba harus 100% (sekarang ${Math.round(total * 100) / 100}%). Aturan tidak diimpor`);
        else {
          const mulaiV = nilai(ATURAN_BARIS[1]);
          const berlaku = (String(mulaiV ?? '').trim() && parseTanggal(mulaiV)) || st.mulai || d.mulaiPembukuan;
          const fv = norm(nilai(ATURAN_BARIS[2]));
          const frekuensi = (Object.entries(FREKUENSI_LABEL).find(([, l]) => norm(l) === fv)?.[0] ?? (fv.includes('semester') ? 'semester' : fv.includes('bulan') ? 'bulanan' : 'tahunan')) as AturanADART['frekuensi'];
          const tr = nilai(ATURAN_BARIS[3]);
          const sama = d.aturan.find((a) => a.berlakuMulai === berlaku);
          const baru: AturanADART = { id: sama?.id ?? uid(), berlakuMulai: berlaku, nomorDokumen: String(nilai(ATURAN_BARIS[0]) ?? '').trim(), frekuensi, tutupRugiDulu: String(tr ?? '').trim() ? ya(tr) : true, pos };
          const ringkas = (a: AturanADART) => JSON.stringify([a.nomorDokumen, a.frekuensi, a.tutupRugiDulu, a.pos.map((x) => [norm(x.nama), x.persen, x.tujuan])]);
          if (!sama || ringkas(sama) !== ringkas(baru)) st.aturan = baru;
        }
      }
    }
  }
}

/** Terapkan perubahan data dasar (urutan tetap agar kode akun yang dibuat sama). */
export function terapkanSetup(d: AppData, st: SetupImpor) {
  Object.assign(d.profil, st.profil);
  if (st.mulai) d.mulaiPembukuan = st.mulai;
  for (const u of st.unitBaru) tambahUnit(d, { id: u.id, nama: u.nama, katalog: u.katalog, sifat: u.sifat, modeStok: u.modeStok });
  for (const u of st.unitUbah) { const x = d.unit.find((y) => y.id === u.id); if (x) x.modeStok = u.modeStok; }
  for (const k of st.kasBaru) tambahRekening(d, { id: k.id, nama: k.nama, jenis: k.jenis, noRekening: k.noRekening, unitId: k.unitId });
  for (const k of st.kasUbah) { const x = d.tempatUang.find((y) => y.id === k.id); if (x) x.noRekening = k.noRekening; }
  if (st.aturan) simpanAturan(d, JSON.parse(JSON.stringify(st.aturan)));
}

export function bacaTemplate(d: AppData, sheets: Sheet[]): HasilTemplate {
  const hasil: HasilTemplate = { setup: setupKosong(), transaksi: [], saldoAwal: null, barang: [], masalah: [] };
  const cari = (nama: string) => sheets.find((s) => norm(s.sheet) === norm(nama));
  // data dasar dulu, pada salinan, agar sheet lain bisa memakai unit/kas yang baru ditulis di file yang sama
  const asli = d;
  d = JSON.parse(JSON.stringify(asli)) as AppData;
  bacaSetup(d, cari, hasil);
  terapkanSetup(d, hasil.setup);
  const units = d.unit.filter((u) => u.aktif);
  const unitUsaha = units.filter((u) => u.id !== PUSAT);
  const kasList = d.tempatUang.filter((k) => k.aktif);
  const tebak = buatPenebak(d);
  const salah = (sheet: string, baris: number, pesan: string) => hasil.masalah.push({ sheet, baris, pesan });
  const unitDari = (v: Sel) => (String(v ?? '').trim() ? cariNama(units, v) : null);

  // ---------- BUKU KAS (atau sheet TRANSAKSI dari template lama)
  const kas = cari(SHEET.kas) ?? cari('TRANSAKSI') ?? (sheets.length === 1 ? sheets[0] : undefined);
  if (kas && kas.data.length) {
    const lama = norm(kas.sheet) === 'transaksi';
    const p = lama
      ? petakan(kas.data, ['Tanggal', 'Jenis', 'Kategori', 'Unit', 'Kas', 'Nominal', 'Keterangan', 'Pihak'], ['Tanggal', 'Jenis', 'Nominal'])
      : petakan(kas.data, KOLOM.kas, ['Tanggal', 'Penerimaan', 'Pengeluaran']);
    if (!p) salah(kas.sheet, 1, lama ? 'Kolom Tanggal, Jenis, dan Nominal tidak ditemukan.' : 'Kolom Tanggal, Penerimaan, dan Pengeluaran tidak ditemukan. Pakai template dari aplikasi.');
    else {
      const ambil = (r: Sel[], k: string) => (p.idx[k] >= 0 ? r[p.idx[k]] : null);
      kas.data.slice(p.mulai).forEach((r, i) => {
        const baris = p.mulai + i + 1;
        if (kosong(r)) return;
        const uraian = String(ambil(r, lama ? 'Keterangan' : 'Uraian') ?? '').trim();
        const rawTgl = ambil(r, 'Tanggal');
        // baris saldo/jumlah dari buku kas lama dilewati diam-diam
        if (!String(rawTgl ?? '').trim() && /^(saldo|jumlah|total|sisa|sub ?total)/i.test(uraian)) return;
        try {
          let jenis: 'masuk' | 'keluar';
          let nominal: number;
          if (lama) {
            const j = norm(ambil(r, 'Jenis'));
            jenis = j.startsWith('m') ? 'masuk' : j.startsWith('k') ? 'keluar' : (null as never);
            if (!jenis) throw new Error('Jenis harus "Masuk" atau "Keluar"');
            nominal = uang(ambil(r, 'Nominal'));
          } else {
            const masuk = uang(ambil(r, 'Penerimaan') ?? 0);
            const keluar = uang(ambil(r, 'Pengeluaran') ?? 0);
            if (masuk > 0 && keluar > 0) throw new Error('Isi Penerimaan atau Pengeluaran saja, jangan keduanya');
            if (!masuk && !keluar) {
              if (/saldo/i.test(uraian)) return;
              throw new Error('Penerimaan dan Pengeluaran kosong');
            }
            jenis = masuk > 0 ? 'masuk' : 'keluar';
            nominal = masuk || keluar;
          }
          if (nominal <= 0) throw new Error('Jumlah uang harus lebih dari 0');
          const tanggal = parseTanggal(rawTgl);
          if (!tanggal) throw new Error(`Tanggal "${rawTgl ?? ''}" tidak terbaca`);
          if (tanggal < d.mulaiPembukuan) throw new Error('Tanggal sebelum mulai pembukuan. Masukkan sebagai saldo awal');
          if (terkunci(d, tanggal)) throw new Error('Bulan ini sudah ditutup');

          let unit = unitDari(ambil(r, 'Unit'));
          if (unit === undefined) throw new Error(`Unit "${ambil(r, 'Unit')}" tidak ditemukan`);
          const kasV = ambil(r, 'Kas');
          const tu = String(kasV ?? '').trim() ? cariNama(kasList, kasV) : kasList.find((k) => k.jenis === 'tunai') ?? kasList[0];
          if (!tu) throw new Error(`Kas "${kasV}" tidak ditemukan`);

          // kategori: tertulis, atau ditebak dari uraian
          const katV = ambil(r, 'Kategori');
          const semua = d.kategori.filter((k) => k.aktif && k.arah === jenis);
          let kat: Kategori | undefined;
          let ditebak = false;
          if (String(katV ?? '').trim()) {
            kat = cariNama(semua, katV);
            if (!kat) throw new Error(`Kategori "${katV}" tidak ada untuk uang ${jenis}`);
          } else {
            kat = tebak(uraian, jenis, semua) ?? semua.find((k) => k.id === (jenis === 'masuk' ? 'm-pendapatan' : 'k-ops-lain')) ?? semua.find((k) => !k.khusus);
            ditebak = true;
            if (!kat) throw new Error('Kategori tidak bisa ditebak, isi kolom Kategori');
          }
          // unit kosong: pendapatan/stok ke satu-satunya unit usaha bila jelas
          if (!unit) unit = (kat.akun === 'PENDAPATAN_UNIT' || kat.khusus === 'beli_stok') && unitUsaha.length === 1 ? unitUsaha[0] : units.find((u) => u.id === PUSAT) ?? units[0];
          if (kat.untukSifat && !kat.untukSifat.includes(unit.sifat as never)) {
            const cocok = unitUsaha.filter((u) => kat!.untukSifat!.includes(u.sifat as never));
            if (!String(ambil(r, 'Unit') ?? '').trim() && cocok.length === 1) unit = cocok[0];
            else throw new Error(`"${kat.nama}" hanya untuk unit ${kat.untukSifat.join('/')}. Isi kolom Unit`);
          }
          if (!kategoriBolehImpor(kat, unit)) {
            if (kat.khusus === 'beli_stok' || kat.khusus === 'jual_stok') throw new Error(`Unit ${unit.nama} mencatat stok per barang. Catat "${kat.nama}" lewat menu Catat`);
            throw new Error(`"${kat.nama}" butuh rincian, catat lewat menu Catat`);
          }
          const pihak = String(ambil(r, 'Pihak') ?? '').trim() || undefined;
          if ((kat.khusus === 'pelunasan_piutang' || kat.khusus === 'bayar_utang') && !pihak) throw new Error('Kolom Pihak wajib untuk pelunasan piutang atau utang');
          const akunLawan = kat.akun === 'PENDAPATAN_UNIT' ? unit.akunPendapatan ?? '7.1.99.99' : kat.akun;
          hasil.transaksi.push({
            sheet: kas.sheet, baris, tebak: ditebak,
            tx: { jenis, tanggal, unitId: unit.id, kasId: tu.id, kategoriId: kat.id, akunLawan, nominal, pihak, keterangan: uraian || kat.nama, sumber: 'impor' },
          });
        } catch (e) {
          salah(kas.sheet, baris, (e as Error).message);
        }
      });
    }
  }

  // ---------- SALDO AWAL, PIUTANG & UTANG, ASET TETAP → satu saldo awal
  const tglSA = dayBefore(d.mulaiPembukuan);
  const inp = inputKosong();
  inp.kas = d.tempatUang.map((k) => ({ tempatUangId: k.id, saldo: 0 }));
  let adaSA = false;

  const sa = cari(SHEET.saldo);
  if (sa && sa.data.length) {
    const p = petakan(sa.data, KOLOM.saldo, ['Pos', 'Nilai']);
    if (!p) salah(sa.sheet, 1, 'Kolom Pos dan Nilai tidak ditemukan');
    else {
      const lama = barisSaldoAwal(d);
      const kasList = d.tempatUang.filter((k) => k.aktif);
      sa.data.slice(p.mulai).forEach((r, i) => {
        const baris = p.mulai + i + 1;
        if (kosong(r)) return;
        const label = r[p.idx['Pos']];
        const siapa = p.idx['Kas / Unit'] >= 0 ? String(r[p.idx['Kas / Unit']] ?? '').trim() : '';
        const nilai = uang(r[p.idx['Nilai']] ?? 0);
        if (!nilai) return;
        type X = { kind: 'kas' | 'stok' | 'modalDesa' | 'modalMasyarakat' | 'donasi'; id?: string; unitId?: string; akun?: string };
        let x: X | undefined;
        const pos = POS_SA.find((q) => norm(q.label) === norm(label)) ?? POS_SA.find((q) => norm(label) && norm(q.label).startsWith(norm(label)));
        if (pos) {
          if (pos.kind === 'kas') {
            if (!siapa) return salah(sa.sheet, baris, 'Isi nama kas/rekening di kolom Kas / Unit');
            const k = cariNama(kasList, siapa);
            if (!k) return salah(sa.sheet, baris, `Kas "${siapa}" tidak ditemukan. Tulis dulu di sheet ${SHEET.rekening}`);
            x = { kind: 'kas', id: k.id };
          } else if (pos.kind === 'stok') {
            if (!siapa) return salah(sa.sheet, baris, 'Isi nama unit di kolom Kas / Unit');
            const u = unitDari(siapa);
            if (!u) return salah(sa.sheet, baris, `Unit "${siapa}" tidak ditemukan. Tulis dulu di sheet ${SHEET.unit}`);
            const cocok = (pos.akun === '1.1.05.01' && u.sifat === 'dagang') || (pos.akun !== '1.1.05.01' && u.sifat === 'produksi');
            if (!cocok) return salah(sa.sheet, baris, `${pos.label} tidak cocok untuk unit "${u.nama}"`);
            x = { kind: 'stok', unitId: u.id, akun: pos.akun };
          } else x = { kind: pos.kind };
        } else {
          x = lama.find((q) => norm(q.label) === norm(label)) ?? lama.find((q) => norm(label) && norm(q.label).startsWith(norm(label)));
          if (!x) return salah(sa.sheet, baris, `Pos "${label}" tidak dikenal. Pilih dari daftar`);
        }
        if (nilai < 0 && x.kind !== 'kas') return salah(sa.sheet, baris, 'Nilai tidak boleh minus');
        adaSA = true;
        if (x.kind === 'kas') inp.kas.find((k) => k.tempatUangId === x!.id)!.saldo += nilai;
        else if (x.kind === 'stok') inp.persediaan.push({ unitId: x.unitId!, akun: x.akun!, nilai });
        else inp[x.kind] += nilai;
      });
    }
  }

  const pu = cari(SHEET.piutang);
  if (pu && pu.data.length) {
    const p = petakan(pu.data, KOLOM.piutang, ['Jenis', 'Nama pihak', 'Jumlah']);
    if (!p) salah(pu.sheet, 1, 'Kolom Jenis, Nama pihak, dan Jumlah tidak ditemukan');
    else
      pu.data.slice(p.mulai).forEach((r, i) => {
        const baris = p.mulai + i + 1;
        if (kosong(r)) return;
        const g = (k: string) => (p.idx[k] >= 0 ? r[p.idx[k]] : null);
        const j = norm(g('Jenis'));
        const pihak = String(g('Nama pihak') ?? '').trim();
        const jumlah = uang(g('Jumlah') ?? 0);
        if (!pihak && !jumlah) return;
        if (!j.startsWith('p') && !j.startsWith('u') && !j.startsWith('h')) return salah(pu.sheet, baris, 'Jenis harus "Piutang" atau "Utang"');
        if (!pihak) return salah(pu.sheet, baris, 'Nama pihak kosong');
        if (jumlah <= 0) return salah(pu.sheet, baris, 'Jumlah harus lebih dari 0');
        const unit = unitDari(g('Unit'));
        if (unit === undefined) return salah(pu.sheet, baris, `Unit "${g('Unit')}" tidak ditemukan`);
        const jt = String(g('Jatuh tempo') ?? '').trim() ? parseTanggal(g('Jatuh tempo')) : tglSA;
        if (!jt) return salah(pu.sheet, baris, 'Tanggal jatuh tempo tidak terbaca');
        adaSA = true;
        const unitId = unit?.id ?? PUSAT;
        if (j.startsWith('p')) inp.piutang.push({ pihak, unitId, jumlah, jatuhTempo: jt });
        else inp.utang.push({ pihak, unitId, jumlah, jatuhTempo: jt, jangkaPanjang: ya(g('Jangka panjang')) });
      });
  }

  const as = cari(SHEET.aset);
  if (as && as.data.length) {
    const p = petakan(as.data, KOLOM.aset, ['Nama aset', 'Harga beli']);
    if (!p) salah(as.sheet, 1, 'Kolom Nama aset dan Harga beli tidak ditemukan');
    else {
      const jenisList = pilihanAset();
      as.data.slice(p.mulai).forEach((r, i) => {
        const baris = p.mulai + i + 1;
        if (kosong(r)) return;
        const g = (k: string) => (p.idx[k] >= 0 ? r[p.idx[k]] : null);
        const nama = String(g('Nama aset') ?? '').trim();
        const harga = uang(g('Harga beli') ?? 0);
        if (!nama && !harga) return;
        if (!nama) return salah(as.sheet, baris, 'Nama aset kosong');
        if (harga <= 0) return salah(as.sheet, baris, 'Harga beli harus lebih dari 0');
        const jv = norm(g('Jenis aset'));
        const jenis = jenisList.find((x) => norm(x.label) === jv || x.jenis === jv || (jv && norm(x.label).startsWith(jv)))?.jenis ?? (jv ? null : 'lainnya');
        if (!jenis) return salah(as.sheet, baris, `Jenis aset "${g('Jenis aset')}" tidak dikenal. Pilih dari daftar`);
        const unit = unitDari(g('Unit'));
        if (unit === undefined) return salah(as.sheet, baris, `Unit "${g('Unit')}" tidak ditemukan`);
        const tb = String(g('Tanggal beli') ?? '').trim() ? parseTanggal(g('Tanggal beli')) : tglSA;
        if (!tb) return salah(as.sheet, baris, 'Tanggal beli tidak terbaca');
        if (tb > tglSA) return salah(as.sheet, baris, 'Dibeli setelah mulai pembukuan. Catat lewat Catat › Beli aset');
        const masaTh = Number(g('Masa manfaat (tahun)')) || 0;
        const masaBulan = masaTh > 0 ? Math.round(masaTh * 12) : undefined;
        const akRaw = g('Akumulasi penyusutan');
        const akumulasi = String(akRaw ?? '').trim() ? uang(akRaw) : akumulasiSampai(jenis, tb, harga, tglSA, masaBulan);
        if (akumulasi > harga) return salah(as.sheet, baris, 'Akumulasi penyusutan melebihi harga beli');
        adaSA = true;
        inp.aset.push({ nama, jenis, unitId: unit?.id ?? PUSAT, tanggalPerolehan: tb, harga, akumulasi, masaManfaatBulan: masaBulan ?? (AKUN_ASET[jenis].masaTahun * 12 || undefined) });
      });
    }
  }
  if (adaSA) hasil.saldoAwal = inp;

  // ---------- BARANG & STOK
  const br = cari(SHEET.barang);
  if (br && br.data.length) {
    const p = petakan(br.data, KOLOM.barang, ['Nama barang']);
    if (!p) salah(br.sheet, 1, 'Kolom Nama barang tidak ditemukan');
    else
      br.data.slice(p.mulai).forEach((r, i) => {
        const baris = p.mulai + i + 1;
        if (kosong(r)) return;
        const g = (k: string) => (p.idx[k] >= 0 ? r[p.idx[k]] : null);
        const nama = String(g('Nama barang') ?? '').trim();
        if (!nama) return salah(br.sheet, baris, 'Nama barang kosong');
        const stokUnit = units.filter((u) => u.sifat === 'dagang' || u.sifat === 'produksi');
        let unit = unitDari(g('Unit'));
        if (unit === undefined) return salah(br.sheet, baris, `Unit "${g('Unit')}" tidak ditemukan`);
        if (!unit) unit = stokUnit.length === 1 ? stokUnit[0] : null;
        if (!unit) return salah(br.sheet, baris, 'Isi kolom Unit');
        if (unit.sifat !== 'dagang' && unit.sifat !== 'produksi') return salah(br.sheet, baris, `${unit.nama} bukan unit dagang atau produksi`);
        if (d.barang.some((b) => b.unitId === unit!.id && norm(b.nama) === norm(nama)) || hasil.barang.some((b) => b.unitId === unit!.id && norm(b.nama) === norm(nama)))
          return salah(br.sheet, baris, `"${nama}" sudah terdaftar di ${unit.nama}`);
        const qty = Number(String(g('Stok awal') ?? '0').replace(',', '.')) || 0;
        const hpp = uang(g('Harga beli per satuan') ?? 0);
        const sudahJalan = d.transaksi.some((t) => t.jenis !== 'saldo_awal' && t.unitId === unit!.id);
        if (qty && sudahJalan) salah(br.sheet, baris, `Stok awal "${nama}" diabaikan karena ${unit.nama} sudah punya transaksi (barang tetap didaftarkan)`);
        hasil.barang.push({
          unitId: unit.id, nama, satuan: String(g('Satuan') ?? '').trim() || 'pcs',
          hargaJual: uang(g('Harga jual') ?? 0),
          qtyAwal: sudahJalan ? 0 : Math.max(0, qty), hargaPokokAwal: hpp,
        });
      });
  }
  return hasil;
}

/** Terapkan hasil impor ke data (dipanggil di dalam mutate: gagal satu, gagal semua). */
export function terapkanTemplate(d: AppData, h: HasilTemplate) {
  terapkanSetup(d, h.setup);
  for (const b of h.barang) d.barang.push({ id: uid(), aktif: true, ...b });
  if (h.saldoAwal) simpanSaldoAwal(d, h.saldoAwal);
  for (const t of [...h.transaksi].sort((a, b) => a.tx.tanggal.localeCompare(b.tx.tanggal))) d.transaksi.push(buatTx(d, t.tx));
}
