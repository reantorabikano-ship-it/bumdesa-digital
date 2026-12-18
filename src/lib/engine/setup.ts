import { nextChildCode, type Account } from './coa';
import { AKUN_PENDAPATAN_DEFAULT, KATALOG_USAHA, kategoriBawaan } from './catalog';
import { allAccounts } from './ledger';
import type { AppData, AturanADART, PosPembagian, SifatUsaha, TempatUang, Unit } from './types';
import { PUSAT } from './types';
import { uid } from './util';

export const DATA_VERSION = 1;

export function dataKosong(): AppData {
  const y = new Date().getFullYear();
  return {
    versi: DATA_VERSION,
    profil: { nama: '', alamat: '', desa: '', kecamatan: '', kabupaten: '', nomorPerdes: '', direktur: '', bendahara: '', pengawas: '' },
    mulaiPembukuan: `${y}-01-01`,
    siap: false,
    akunKustom: [],
    unit: [{ id: PUSAT, nama: 'Kantor Pusat', sifat: 'pusat', katalog: 'pusat', akunPendapatan: '4.1.05.99', modeStok: 'opname', aktif: true }],
    tempatUang: [{ id: 'kas-tunai', nama: 'Kas Tunai', jenis: 'tunai', akun: '1.1.01.01', unitId: PUSAT, aktif: true }],
    kategori: kategoriBawaan(),
    transaksi: [],
    aset: [],
    barang: [],
    stokOpname: [],
    aturan: [],
    tarifPiutang: { lancarHari: 30, kurangLancarHari: 90, diragukanHari: 180, persen: [0.5, 10, 50, 100] },
    tahunDitutup: [],
    bulanDitutup: [],
    riwayat: [],
  };
}

function addAccount(data: AppData, parent: string, name: string, normal: Account['normal'], from = 1): string {
  const used = allAccounts(data).map((a) => a.code);
  const code = nextChildCode(parent, used, from);
  data.akunKustom.push({ code, name, normal, custom: true });
  return code;
}

/** Menambah unit usaha dari katalog atau buatan sendiri, lengkap dengan akun RK & sub-akun pendapatan. */
export function tambahUnit(data: AppData, opts: { nama: string; katalog?: string; sifat?: Exclude<SifatUsaha, 'pusat'>; id?: string; modeStok?: Unit['modeStok'] }): Unit {
  const kat = KATALOG_USAHA.find((k) => k.key === opts.katalog);
  const sifat = kat?.sifat ?? opts.sifat ?? 'jasa';
  const akunRK = addAccount(data, '1.1.99.00', 'RK Unit ' + opts.nama, 'D');
  let akunPendapatan = kat?.akunPendapatan ?? AKUN_PENDAPATAN_DEFAULT[sifat];
  if (!kat) {
    const parent = sifat === 'dagang' ? '4.2.01.00' : sifat === 'produksi' ? '4.3.01.00' : '4.1.05.00';
    akunPendapatan = addAccount(data, parent, 'Pendapatan ' + opts.nama, 'K', 10);
  }
  const unit: Unit = { id: opts.id ?? uid(), nama: opts.nama, sifat, katalog: kat?.key ?? 'custom', akunPendapatan, akunRK, modeStok: opts.modeStok ?? 'opname', aktif: true };
  data.unit.push(unit);
  return unit;
}

export function tambahRekening(data: AppData, opts: { nama: string; noRekening?: string; unitId?: string; jenis?: TempatUang['jenis']; id?: string }): TempatUang {
  const jenis = opts.jenis ?? 'bank';
  const akun = jenis === 'kecil' && !data.tempatUang.some((k) => k.akun === '1.1.01.98') ? '1.1.01.98' : addAccount(data, '1.1.01.00', jenis === 'bank' ? 'Kas di Bank ' + opts.nama : opts.nama, 'D', 2);
  const k: TempatUang = { id: opts.id ?? uid(), nama: opts.nama, jenis, akun, unitId: opts.unitId ?? PUSAT, noRekening: opts.noRekening, aktif: true };
  data.tempatUang.push(k);
  return k;
}

/** Simpan aturan AD/ART; pos dicadangkan/lain otomatis mendapat sub-akun saldo laba. */
export function simpanAturan(data: AppData, aturan: AturanADART): AturanADART {
  const total = aturan.pos.reduce((s, p) => s + Number(p.persen || 0), 0);
  if (Math.abs(total - 100) > 0.001) throw new Error(`Total persentase harus 100% (sekarang ${total}%)`);
  for (const p of aturan.pos as PosPembagian[]) {
    if ((p.tujuan === 'dicadangkan' || p.tujuan === 'lain') && !p.akun) p.akun = addAccount(data, '3.3.01.00', 'Saldo Laba Dicadangkan — ' + p.nama, 'K', 4);
  }
  const i = data.aturan.findIndex((a) => a.id === aturan.id);
  if (i >= 0) data.aturan[i] = aturan;
  else data.aturan.push(aturan);
  return aturan;
}

/* ---------- Hapus / ubah data master (dengan pengaman) ---------- */

/** Alasan sebuah unit tidak boleh dihapus; kosong = boleh. */
export function alasanTidakBisaHapusUnit(data: AppData, id: string): string {
  if (id === PUSAT) return 'Kantor Pusat tidak bisa dihapus.';
  const n = data.transaksi.filter((t) => t.unitId === id || t.lines.some((l) => l.unitId === id)).length;
  if (n) return `Unit ini sudah dipakai di ${n} transaksi.`;
  if (data.aset.some((a) => a.unitId === id)) return 'Unit ini memiliki aset tetap.';
  if (data.barang.some((b) => b.unitId === id)) return 'Unit ini memiliki daftar barang.';
  const kas = data.tempatUang.filter((k) => k.unitId === id);
  if (kas.length) return `Unit ini memegang kas "${kas[0].nama}". Hapus kas tersebut lebih dulu.`;
  return '';
}

function akunDipakai(data: AppData, code: string): boolean {
  return data.transaksi.some((t) => t.lines.some((l) => l.akun === code)) || data.kategori.some((k) => k.akun === code) || data.unit.some((u) => u.akunPendapatan === code || u.akunRK === code);
}
function buangAkunKustom(data: AppData, code?: string) {
  if (!code) return;
  if (akunDipakai(data, code)) return;
  data.akunKustom = data.akunKustom.filter((a) => a.code !== code);
}

export function hapusUnit(data: AppData, id: string) {
  const alasan = alasanTidakBisaHapusUnit(data, id);
  if (alasan) throw new Error(alasan);
  const u = data.unit.find((x) => x.id === id);
  if (!u) return;
  data.unit = data.unit.filter((x) => x.id !== id);
  data.stokOpname = data.stokOpname.filter((s) => s.unitId !== id);
  buangAkunKustom(data, u.akunRK);
  if (u.katalog === 'custom') buangAkunKustom(data, u.akunPendapatan);
}

export function ubahNamaUnit(data: AppData, id: string, nama: string) {
  const u = data.unit.find((x) => x.id === id);
  if (!u || !nama.trim()) return;
  u.nama = nama.trim();
  const rk = data.akunKustom.find((a) => a.code === u.akunRK);
  if (rk) rk.name = 'RK Unit ' + u.nama;
  if (u.katalog === 'custom') {
    const p = data.akunKustom.find((a) => a.code === u.akunPendapatan);
    if (p) p.name = 'Pendapatan ' + u.nama;
  }
}

export function alasanTidakBisaHapusKas(data: AppData, id: string): string {
  const k = data.tempatUang.find((x) => x.id === id);
  if (!k) return '';
  if (id === 'kas-tunai') return 'Kas Tunai Kantor Pusat adalah kas utama dan tidak bisa dihapus.';
  const n = data.transaksi.filter((t) => t.lines.some((l) => l.akun === k.akun)).length;
  if (n) return `Kas ini sudah dipakai di ${n} transaksi.`;
  return '';
}

export function hapusKas(data: AppData, id: string) {
  const alasan = alasanTidakBisaHapusKas(data, id);
  if (alasan) throw new Error(alasan);
  const k = data.tempatUang.find((x) => x.id === id);
  if (!k) return;
  data.tempatUang = data.tempatUang.filter((x) => x.id !== id);
  buangAkunKustom(data, k.akun);
}

export function ubahKas(data: AppData, id: string, nama: string, noRekening?: string) {
  const k = data.tempatUang.find((x) => x.id === id);
  if (!k || !nama.trim()) return;
  k.nama = nama.trim();
  k.noRekening = noRekening?.trim() || undefined;
  const a = data.akunKustom.find((x) => x.code === k.akun);
  if (a) a.name = k.jenis === 'bank' ? 'Kas di Bank ' + k.nama : k.nama;
}

export function alasanTidakBisaHapusKategori(data: AppData, id: string): string {
  const k = data.kategori.find((x) => x.id === id);
  if (!k) return '';
  if (k.bawaan) return 'Kategori bawaan tidak bisa dihapus, tetapi bisa disembunyikan.';
  const n = data.transaksi.filter((t) => t.kategoriId === id).length;
  if (n) return `Kategori ini sudah dipakai di ${n} transaksi. Sembunyikan saja agar tidak muncul lagi.`;
  return '';
}

export function hapusKategori(data: AppData, id: string) {
  const alasan = alasanTidakBisaHapusKategori(data, id);
  if (alasan) throw new Error(alasan);
  data.kategori = data.kategori.filter((x) => x.id !== id);
}

export function alasanTidakBisaHapusBarang(data: AppData, id: string): string {
  const n = data.transaksi.filter((t) => t.items?.some((i) => i.barangId === id)).length;
  if (n) return `Barang ini sudah dipakai di ${n} transaksi. Arsipkan saja.`;
  const b = data.barang.find((x) => x.id === id);
  if (b && b.qtyAwal) return 'Barang ini punya stok awal. Arsipkan saja.';
  return '';
}

export function hapusBarang(data: AppData, id: string) {
  const alasan = alasanTidakBisaHapusBarang(data, id);
  if (alasan) throw new Error(alasan);
  data.barang = data.barang.filter((x) => x.id !== id);
}

export function alasanTidakBisaHapusAturan(data: AppData, id: string): string {
  const berlaku = (tgl: string) => [...data.aturan].filter((a) => a.berlakuMulai <= tgl).sort((a, b) => b.berlakuMulai.localeCompare(a.berlakuMulai))[0]?.id;
  if (data.transaksi.some((t) => t.jenis === 'bagi_hasil' && !t.batal && berlaku(t.tanggal) === id)) return 'Aturan ini sudah dipakai untuk bagi hasil yang tercatat. Buka kunci periodenya dulu bila ingin menghapus.';
  return '';
}

export function hapusAturan(data: AppData, id: string) {
  const alasan = alasanTidakBisaHapusAturan(data, id);
  if (alasan) throw new Error(alasan);
  data.aturan = data.aturan.filter((a) => a.id !== id);
}
