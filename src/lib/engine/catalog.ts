import type { Kategori, SifatUsaha } from './types';

/** Katalog jenis usaha mengikuti akun pendapatan Kepmendesa 136/2022. */
export interface JenisUsaha {
  key: string;
  nama: string;
  sifat: Exclude<SifatUsaha, 'pusat'>;
  akunPendapatan: string;
  ikon: string;
}

export const KATALOG_USAHA: JenisUsaha[] = [
  { key: 'toko', nama: 'Toko / Minimarket / Sembako', sifat: 'dagang', akunPendapatan: '4.2.01.07', ikon: '🏪' },
  { key: 'bbm', nama: 'Pangkalan BBM / Pertashop', sifat: 'dagang', akunPendapatan: '4.2.01.06', ikon: '⛽' },
  { key: 'suvenir', nama: 'Kerajinan / Suvenir', sifat: 'dagang', akunPendapatan: '4.2.01.03', ikon: '🧺' },
  { key: 'pertanian', nama: 'Hasil Tani / Kopi', sifat: 'dagang', akunPendapatan: '4.2.01.05', ikon: '🌾' },
  { key: 'restoran', nama: 'Rumah Makan / Restoran', sifat: 'produksi', akunPendapatan: '4.3.01.02', ikon: '🍲' },
  { key: 'katering', nama: 'Katering', sifat: 'produksi', akunPendapatan: '4.3.01.01', ikon: '🍱' },
  { key: 'produksi', nama: 'Produksi Olahan Lainnya', sifat: 'produksi', akunPendapatan: '4.3.01.05', ikon: '🏭' },
  { key: 'wisata', nama: 'Wisata Desa', sifat: 'jasa', akunPendapatan: '4.1.01.01', ikon: '🏞️' },
  { key: 'air', nama: 'Pengelolaan Air Bersih', sifat: 'jasa', akunPendapatan: '4.1.02.01', ikon: '🚰' },
  { key: 'sampah', nama: 'Pengelolaan Sampah', sifat: 'jasa', akunPendapatan: '4.1.03.01', ikon: '♻️' },
  { key: 'sewa_gedung', nama: 'Sewa Gedung / Aula', sifat: 'jasa', akunPendapatan: '4.1.04.03', ikon: '🏛️' },
  { key: 'sewa_kios', nama: 'Sewa Kios / Pasar Desa', sifat: 'jasa', akunPendapatan: '4.1.04.02', ikon: '🏬' },
  { key: 'sewa_alat', nama: 'Sewa Alat / Kendaraan', sifat: 'jasa', akunPendapatan: '4.1.04.99', ikon: '🚜' },
  { key: 'ppob', nama: 'Jasa Pembayaran (PPOB/Listrik)', sifat: 'jasa', akunPendapatan: '4.1.05.01', ikon: '💳' },
  { key: 'transportasi', nama: 'Transportasi', sifat: 'jasa', akunPendapatan: '4.1.06.01', ikon: '🚐' },
  { key: 'parkir', nama: 'Parkir', sifat: 'jasa', akunPendapatan: '4.1.07.02', ikon: '🅿️' },
  { key: 'pelatihan', nama: 'Pelatihan', sifat: 'jasa', akunPendapatan: '4.1.09.01', ikon: '🎓' },
  { key: 'homestay', nama: 'Penginapan / Homestay', sifat: 'jasa', akunPendapatan: '4.1.10.01', ikon: '🛏️' },
  { key: 'komisi', nama: 'Agen / Komisi', sifat: 'jasa', akunPendapatan: '4.1.11.01', ikon: '🤝' },
  { key: 'jasa_lain', nama: 'Jasa Pelayanan Lainnya', sifat: 'jasa', akunPendapatan: '4.1.05.99', ikon: '🛠️' },
];

export const AKUN_PENDAPATAN_DEFAULT: Record<Exclude<SifatUsaha, 'pusat'>, string> = {
  dagang: '4.2.01.07',
  produksi: '4.3.01.05',
  jasa: '4.1.05.99',
};

type K = Omit<Kategori, 'id' | 'aktif' | 'bawaan'> & { id: string };

/**
 * Kategori bawaan. `akun: 'PENDAPATAN_UNIT'` diganti akun pendapatan unit saat transaksi dibuat.
 */
export const KATEGORI_BAWAAN: K[] = [
  // ---- Uang masuk
  { id: 'm-pendapatan', nama: 'Pendapatan usaha', arah: 'masuk', akun: 'PENDAPATAN_UNIT', ikon: '💰' },
  { id: 'm-jual-barang', nama: 'Jual barang (pilih barang)', arah: 'masuk', akun: 'PENDAPATAN_UNIT', ikon: '🛒', untukSifat: ['dagang', 'produksi'], khusus: 'jual_stok' },
  { id: 'm-piutang', nama: 'Terima pelunasan piutang', arah: 'masuk', akun: '1.1.03.01', ikon: '📥', khusus: 'pelunasan_piutang' },
  { id: 'm-bunga', nama: 'Bunga / jasa giro bank', arah: 'masuk', akun: '7.1.01.01', ikon: '🏦' },
  { id: 'm-modal-desa', nama: 'Penyertaan modal desa', arah: 'masuk', akun: '3.1.01.01', ikon: '🏛️' },
  { id: 'm-modal-masy', nama: 'Penyertaan modal masyarakat', arah: 'masuk', akun: '3.1.02.01', ikon: '👥' },
  { id: 'm-donasi', nama: 'Hibah / donasi', arah: 'masuk', akun: '3.4.01.01', ikon: '🎁' },
  { id: 'm-pinjaman', nama: 'Terima pinjaman bank', arah: 'masuk', akun: '2.2.01.01', ikon: '🏦' },
  { id: 'm-pinjaman-lain', nama: 'Terima pinjaman pihak lain', arah: 'masuk', akun: '2.2.02.01', ikon: '🤝' },
  { id: 'm-lain', nama: 'Pendapatan lain-lain', arah: 'masuk', akun: '7.1.99.99', ikon: '➕' },

  // ---- Uang keluar
  { id: 'k-beli-dagang', nama: 'Beli barang dagangan', arah: 'keluar', akun: '1.1.05.01', ikon: '📦', untukSifat: ['dagang'], khusus: 'beli_stok' },
  { id: 'k-beli-bahan', nama: 'Beli bahan baku', arah: 'keluar', akun: '1.1.05.02', ikon: '🥬', untukSifat: ['produksi'], khusus: 'beli_stok' },
  { id: 'k-gaji-adum', nama: 'Gaji / honor pengurus', arah: 'keluar', akun: '6.1.01.01', ikon: '👔' },
  { id: 'k-gaji-ops', nama: 'Upah pekerja operasional', arah: 'keluar', akun: '6.2.01.01', ikon: '👷' },
  { id: 'k-listrik', nama: 'Listrik', arah: 'keluar', akun: '6.1.04.01', ikon: '💡' },
  { id: 'k-internet', nama: 'Telepon / internet / pulsa', arah: 'keluar', akun: '6.1.04.02', ikon: '📶' },
  { id: 'k-atk', nama: 'ATK & fotokopi', arah: 'keluar', akun: '6.1.02.01', ikon: '✏️' },
  { id: 'k-konsumsi', nama: 'Konsumsi rapat', arah: 'keluar', akun: '6.1.02.03', ikon: '☕' },
  { id: 'k-pemeliharaan', nama: 'Pemeliharaan & perbaikan', arah: 'keluar', akun: '6.1.03.01', ikon: '🔧' },
  { id: 'k-sewa', nama: 'Sewa tempat / alat', arah: 'keluar', akun: '6.1.05.01', ikon: '🏠' },
  { id: 'k-kebersihan', nama: 'Kebersihan & keamanan', arah: 'keluar', akun: '6.1.06.01', ikon: '🧹' },
  { id: 'k-transport', nama: 'Transportasi / BBM', arah: 'keluar', akun: '6.1.99.04', ikon: '🚗' },
  { id: 'k-perjalanan', nama: 'Perjalanan dinas', arah: 'keluar', akun: '6.1.99.03', ikon: '🧳' },
  { id: 'k-promosi', nama: 'Iklan & promosi', arah: 'keluar', akun: '6.3.02.01', ikon: '📣' },
  { id: 'k-sosial', nama: 'Dana sosial', arah: 'keluar', akun: '6.3.02.03', ikon: '❤️' },
  { id: 'k-ops-lain', nama: 'Biaya operasional lainnya', arah: 'keluar', akun: '6.2.99.99', ikon: '⚙️' },
  { id: 'k-adum-lain', nama: 'Biaya kantor lainnya', arah: 'keluar', akun: '6.1.99.99', ikon: '🗂️' },
  { id: 'k-admin-bank', nama: 'Biaya admin bank', arah: 'keluar', akun: '7.2.01.01', ikon: '🏦' },
  { id: 'k-pajak', nama: 'Bayar pajak', arah: 'keluar', akun: '7.3.01.99', ikon: '🧾' },
  { id: 'k-utang', nama: 'Bayar utang ke pemasok', arah: 'keluar', akun: '2.1.01.01', ikon: '📤', khusus: 'bayar_utang' },
  { id: 'k-angsuran', nama: 'Angsuran pinjaman (pokok + bunga)', arah: 'keluar', akun: '2.2.01.01', ikon: '🏦', khusus: 'angsuran' },
  { id: 'k-aset', nama: 'Beli aset (kendaraan, mesin, meubel, gedung)', arah: 'keluar', akun: '1.3.03.01', ikon: '🚚', khusus: 'beli_aset' },
  { id: 'k-bagi-hasil', nama: 'Setor bagi hasil ke desa / masyarakat', arah: 'keluar', akun: '2.1.99.01', ikon: '🏛️', khusus: 'setor_bagi_hasil' },
  { id: 'k-lain', nama: 'Beban lain-lain', arah: 'keluar', akun: '7.2.99.99', ikon: '➖' },
];

export const kategoriBawaan = (): Kategori[] =>
  KATEGORI_BAWAAN.map((k) => ({ ...k, aktif: true, bawaan: true }));
