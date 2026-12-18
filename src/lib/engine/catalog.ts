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
  { key: 'toko', nama: 'Toko / Minimarket / Sembako', sifat: 'dagang', akunPendapatan: '4.2.01.07', ikon: 'store' },
  { key: 'bbm', nama: 'Pangkalan BBM / Pertashop', sifat: 'dagang', akunPendapatan: '4.2.01.06', ikon: 'fuel' },
  { key: 'suvenir', nama: 'Kerajinan / Suvenir', sifat: 'dagang', akunPendapatan: '4.2.01.03', ikon: 'shopping-basket' },
  { key: 'pertanian', nama: 'Hasil Tani / Kopi', sifat: 'dagang', akunPendapatan: '4.2.01.05', ikon: 'wheat' },
  { key: 'restoran', nama: 'Rumah Makan / Restoran', sifat: 'produksi', akunPendapatan: '4.3.01.02', ikon: 'soup' },
  { key: 'katering', nama: 'Katering', sifat: 'produksi', akunPendapatan: '4.3.01.01', ikon: 'utensils' },
  { key: 'produksi', nama: 'Produksi Olahan Lainnya', sifat: 'produksi', akunPendapatan: '4.3.01.05', ikon: 'factory' },
  { key: 'wisata', nama: 'Wisata Desa', sifat: 'jasa', akunPendapatan: '4.1.01.01', ikon: 'mountain-snow' },
  { key: 'air', nama: 'Pengelolaan Air Bersih', sifat: 'jasa', akunPendapatan: '4.1.02.01', ikon: 'droplets' },
  { key: 'sampah', nama: 'Pengelolaan Sampah', sifat: 'jasa', akunPendapatan: '4.1.03.01', ikon: 'recycle' },
  { key: 'sewa_gedung', nama: 'Sewa Gedung / Aula', sifat: 'jasa', akunPendapatan: '4.1.04.03', ikon: 'building-2' },
  { key: 'sewa_kios', nama: 'Sewa Kios / Pasar Desa', sifat: 'jasa', akunPendapatan: '4.1.04.02', ikon: 'building' },
  { key: 'sewa_alat', nama: 'Sewa Alat / Kendaraan', sifat: 'jasa', akunPendapatan: '4.1.04.99', ikon: 'tractor' },
  { key: 'ppob', nama: 'Jasa Pembayaran (PPOB/Listrik)', sifat: 'jasa', akunPendapatan: '4.1.05.01', ikon: 'credit-card' },
  { key: 'transportasi', nama: 'Transportasi', sifat: 'jasa', akunPendapatan: '4.1.06.01', ikon: 'bus' },
  { key: 'parkir', nama: 'Parkir', sifat: 'jasa', akunPendapatan: '4.1.07.02', ikon: 'square-parking' },
  { key: 'pelatihan', nama: 'Pelatihan', sifat: 'jasa', akunPendapatan: '4.1.09.01', ikon: 'graduation-cap' },
  { key: 'homestay', nama: 'Penginapan / Homestay', sifat: 'jasa', akunPendapatan: '4.1.10.01', ikon: 'bed-double' },
  { key: 'komisi', nama: 'Agen / Komisi', sifat: 'jasa', akunPendapatan: '4.1.11.01', ikon: 'handshake' },
  { key: 'jasa_lain', nama: 'Jasa Pelayanan Lainnya', sifat: 'jasa', akunPendapatan: '4.1.05.99', ikon: 'hammer' },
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
  { id: 'm-pendapatan', nama: 'Pendapatan usaha', arah: 'masuk', akun: 'PENDAPATAN_UNIT', ikon: 'coins' },
  { id: 'm-jual-barang', nama: 'Jual barang (pilih barang)', arah: 'masuk', akun: 'PENDAPATAN_UNIT', ikon: 'shopping-cart', untukSifat: ['dagang', 'produksi'], khusus: 'jual_stok' },
  { id: 'm-piutang', nama: 'Terima pelunasan piutang', arah: 'masuk', akun: '1.1.03.01', ikon: 'inbox', khusus: 'pelunasan_piutang' },
  { id: 'm-bunga', nama: 'Bunga / jasa giro bank', arah: 'masuk', akun: '7.1.01.01', ikon: 'landmark' },
  { id: 'm-modal-desa', nama: 'Penyertaan modal desa', arah: 'masuk', akun: '3.1.01.01', ikon: 'building-2' },
  { id: 'm-modal-masy', nama: 'Penyertaan modal masyarakat', arah: 'masuk', akun: '3.1.02.01', ikon: 'users' },
  { id: 'm-donasi', nama: 'Hibah / donasi', arah: 'masuk', akun: '3.4.01.01', ikon: 'gift' },
  { id: 'm-pinjaman', nama: 'Terima pinjaman bank', arah: 'masuk', akun: '2.2.01.01', ikon: 'landmark' },
  { id: 'm-pinjaman-lain', nama: 'Terima pinjaman pihak lain', arah: 'masuk', akun: '2.2.02.01', ikon: 'handshake' },
  { id: 'm-lain', nama: 'Pendapatan lain-lain', arah: 'masuk', akun: '7.1.99.99', ikon: 'circle-plus' },

  // ---- Uang keluar
  { id: 'k-beli-dagang', nama: 'Beli barang dagangan', arah: 'keluar', akun: '1.1.05.01', ikon: 'package', untukSifat: ['dagang'], khusus: 'beli_stok' },
  { id: 'k-beli-bahan', nama: 'Beli bahan baku', arah: 'keluar', akun: '1.1.05.02', ikon: 'sprout', untukSifat: ['produksi'], khusus: 'beli_stok' },
  { id: 'k-gaji-adum', nama: 'Gaji / honor pengurus', arah: 'keluar', akun: '6.1.01.01', ikon: 'briefcase' },
  { id: 'k-gaji-ops', nama: 'Upah pekerja operasional', arah: 'keluar', akun: '6.2.01.01', ikon: 'hard-hat' },
  { id: 'k-listrik', nama: 'Listrik', arah: 'keluar', akun: '6.1.04.01', ikon: 'lightbulb' },
  { id: 'k-internet', nama: 'Telepon / internet / pulsa', arah: 'keluar', akun: '6.1.04.02', ikon: 'wifi' },
  { id: 'k-atk', nama: 'ATK & fotokopi', arah: 'keluar', akun: '6.1.02.01', ikon: 'pen-line' },
  { id: 'k-konsumsi', nama: 'Konsumsi rapat', arah: 'keluar', akun: '6.1.02.03', ikon: 'coffee' },
  { id: 'k-pemeliharaan', nama: 'Pemeliharaan & perbaikan', arah: 'keluar', akun: '6.1.03.01', ikon: 'wrench' },
  { id: 'k-sewa', nama: 'Sewa tempat / alat', arah: 'keluar', akun: '6.1.05.01', ikon: 'house' },
  { id: 'k-kebersihan', nama: 'Kebersihan & keamanan', arah: 'keluar', akun: '6.1.06.01', ikon: 'brush' },
  { id: 'k-transport', nama: 'Transportasi / BBM', arah: 'keluar', akun: '6.1.99.04', ikon: 'car' },
  { id: 'k-perjalanan', nama: 'Perjalanan dinas', arah: 'keluar', akun: '6.1.99.03', ikon: 'luggage' },
  { id: 'k-promosi', nama: 'Iklan & promosi', arah: 'keluar', akun: '6.3.02.01', ikon: 'megaphone' },
  { id: 'k-sosial', nama: 'Dana sosial', arah: 'keluar', akun: '6.3.02.03', ikon: 'heart' },
  { id: 'k-ops-lain', nama: 'Biaya operasional lainnya', arah: 'keluar', akun: '6.2.99.99', ikon: 'cog' },
  { id: 'k-adum-lain', nama: 'Biaya kantor lainnya', arah: 'keluar', akun: '6.1.99.99', ikon: 'folder' },
  { id: 'k-admin-bank', nama: 'Biaya admin bank', arah: 'keluar', akun: '7.2.01.01', ikon: 'landmark' },
  { id: 'k-pajak', nama: 'Bayar pajak', arah: 'keluar', akun: '7.3.01.99', ikon: 'receipt' },
  { id: 'k-utang', nama: 'Bayar utang ke pemasok', arah: 'keluar', akun: '2.1.01.01', ikon: 'send', khusus: 'bayar_utang' },
  { id: 'k-angsuran', nama: 'Angsuran pinjaman (pokok + bunga)', arah: 'keluar', akun: '2.2.01.01', ikon: 'landmark', khusus: 'angsuran' },
  { id: 'k-aset', nama: 'Beli aset (kendaraan, mesin, meubel, gedung)', arah: 'keluar', akun: '1.3.03.01', ikon: 'truck', khusus: 'beli_aset' },
  { id: 'k-bagi-hasil', nama: 'Setor bagi hasil ke desa / masyarakat', arah: 'keluar', akun: '2.1.99.01', ikon: 'building-2', khusus: 'setor_bagi_hasil' },
  { id: 'k-lain', nama: 'Beban lain-lain', arah: 'keluar', akun: '7.2.99.99', ikon: 'circle-minus' },
];

export const kategoriBawaan = (): Kategori[] =>
  KATEGORI_BAWAAN.map((k) => ({ ...k, aktif: true, bawaan: true }));
