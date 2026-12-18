/** Tur panduan singkat: menyorot bagian penting aplikasi satu per satu. */
export interface LangkahTur { target: string; judul: string; isi: string }

export const LANGKAH_TUR: LangkahTur[] = [
  { target: 'saldo', judul: 'Saldo kas & bank', isi: 'Semua uang BUM Desa terlihat di sini dan selalu dihitung otomatis dari transaksi.' },
  { target: 'catat-cepat', judul: 'Catat dalam hitungan detik', isi: 'Ketuk Uang masuk atau Uang keluar, pilih jenisnya, isi jumlah. Jurnal dibuat otomatis.' },
  { target: 'perhatian', judul: 'Pengingat', isi: 'Hal yang perlu diselesaikan muncul di sini, misalnya tutup buku bulanan atau piutang jatuh tempo.' },
  { target: 'tab-catat', judul: 'Menu Catat', isi: 'Semua jenis transaksi ada di sini: penjualan, belanja, piutang, pindah kas, sampai beli aset.' },
  { target: 'tab-laporan', judul: 'Laporan resmi', isi: 'Laba rugi, posisi keuangan, arus kas, perubahan ekuitas, dan CaLK. Bisa disimpan sebagai PDF atau Excel.' },
  { target: 'tab-lainnya', judul: 'Lainnya', isi: 'Impor catatan lama dari Excel, tutup buku, cadangan data, dan pengaturan ada di sini.' },
];

const KUNCI = 'bd:tur-selesai';
export const tur = $state<{ aktif: boolean }>({ aktif: false });

export function mulaiTur() { tur.aktif = true; }
export function selesaiTur() { tur.aktif = false; localStorage.setItem(KUNCI, '1'); }
export const turPernahSelesai = () => localStorage.getItem(KUNCI) === '1';
