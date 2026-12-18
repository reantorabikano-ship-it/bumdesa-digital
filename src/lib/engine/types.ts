import type { Account } from './coa';

export type ISODate = string; // 'YYYY-MM-DD'
export type Rupiah = number; // bilangan bulat rupiah

export const PUSAT = 'pusat';

export type SifatUsaha = 'pusat' | 'dagang' | 'jasa' | 'produksi';

export interface Unit {
  id: string;
  nama: string;
  sifat: SifatUsaha;
  /** kunci katalog jenis usaha (lihat catalog.ts) atau 'custom' */
  katalog: string;
  /** akun pendapatan bawaan unit (detail) */
  akunPendapatan?: string;
  /** akun RK Unit di buku Kantor Pusat (1.1.99.xx) */
  akunRK?: string;
  /** cara mencatat stok untuk unit dagang/produksi */
  modeStok: 'opname' | 'barang';
  aktif: boolean;
}

export interface TempatUang {
  id: string;
  nama: string;
  jenis: 'tunai' | 'bank' | 'kecil';
  akun: string; // 1.1.01.xx
  unitId: string; // pemilik (untuk akun RK)
  noRekening?: string;
  aktif: boolean;
}

export type Aktivitas = 'operasi' | 'investasi' | 'pendanaan';

export interface Kategori {
  id: string;
  nama: string;
  arah: 'masuk' | 'keluar';
  akun: string; // akun lawan kas (detail)
  ikon: string;
  /** batasi ke sifat unit tertentu; kosong = semua */
  untukSifat?: SifatUsaha[];
  /** perilaku khusus */
  khusus?: 'angsuran' | 'beli_aset' | 'pelunasan_piutang' | 'bayar_utang' | 'setor_bagi_hasil' | 'beli_stok' | 'jual_stok';
  bawaan?: boolean;
  aktif: boolean;
}

export interface JournalLine {
  akun: string;
  unitId: string;
  debit: Rupiah;
  kredit: Rupiah;
  /** nama pelanggan/pemasok untuk kartu piutang/utang */
  pihak?: string;
  asetId?: string;
  /** jatuh tempo per baris (dipakai untuk saldo awal piutang/utang) */
  jatuhTempo?: ISODate;
}

export type JenisTransaksi =
  | 'masuk'
  | 'keluar'
  | 'pindah'
  | 'jual_tempo'
  | 'beli_tempo'
  | 'jual_aset'
  | 'saldo_awal'
  | 'penyesuaian'
  | 'bagi_hasil'
  | 'penutup'
  | 'jurnal_umum';

export interface ItemBaris {
  barangId: string;
  qty: number;
  harga: Rupiah; // harga satuan (beli atau jual)
}

export interface Transaksi {
  id: string;
  nomor: string; // BKM-0001 / BKK-0001 / BM-0001 / JP-0001 ...
  tanggal: ISODate;
  jenis: JenisTransaksi;
  unitId: string;
  keterangan: string;
  nominal: Rupiah;
  kasId?: string;
  kasTujuanId?: string;
  kategoriId?: string;
  akunLawan?: string;
  pihak?: string;
  jatuhTempo?: ISODate;
  /** angsuran: bagian bunga dari nominal */
  bunga?: Rupiah;
  items?: ItemBaris[];
  asetId?: string;
  fotoNota?: string; // path/dataURL
  /** baris jurnal hasil posting (disimpan agar laporan konsisten & bisa diaudit) */
  lines: JournalLine[];
  /** penanda sumber otomatis (mis. 'susut:2026-01', 'hpp:2026-01:unitId') */
  sumber?: string;
  batal?: boolean;
  dibuat: string;
  diubah: string;
}

export type JenisAset = 'tanah' | 'kendaraan' | 'mesin' | 'komputer' | 'meubel' | 'gedung' | 'alat_berat' | 'lainnya';

export interface Aset {
  id: string;
  nama: string;
  jenis: JenisAset;
  unitId: string;
  tanggalPerolehan: ISODate;
  harga: Rupiah;
  masaManfaatBulan: number; // 0 = tidak disusutkan
  /** akumulasi penyusutan pada tanggal mulai pembukuan (untuk aset saldo awal) */
  akumulasiAwal: Rupiah;
  /** true bila berasal dari saldo awal */
  dariSaldoAwal: boolean;
  tanggalLepas?: ISODate;
}

export interface Barang {
  id: string;
  unitId: string;
  nama: string;
  satuan: string;
  hargaJual: Rupiah;
  /** stok & harga pokok awal saat barang didaftarkan */
  qtyAwal: number;
  hargaPokokAwal: Rupiah;
  aktif: boolean;
}

export interface StokOpname {
  id: string;
  unitId: string;
  tanggal: ISODate; // akhir bulan
  nilai: Rupiah; // nilai persediaan akhir (dagang atau bahan+barang jadi)
  akun: string; // 1.1.05.01 / 1.1.05.02 / 1.1.05.04
  catatan?: string;
}

export type TujuanPos = 'desa' | 'masyarakat' | 'dicadangkan' | 'tidak_dicadangkan' | 'lain';

export interface PosPembagian {
  id: string;
  nama: string;
  persen: number; // 0..100
  tujuan: TujuanPos;
  /** akun sub saldo laba dicadangkan (untuk tujuan dicadangkan/lain) */
  akun?: string;
}

export interface AturanADART {
  id: string;
  berlakuMulai: ISODate;
  nomorDokumen: string;
  frekuensi: 'tahunan' | 'semester' | 'bulanan';
  tutupRugiDulu: boolean;
  pos: PosPembagian[];
}

export interface TarifPiutang {
  /** batas hari lewat jatuh tempo (inklusif) & persen penyisihan */
  lancarHari: number;
  kurangLancarHari: number;
  diragukanHari: number;
  persen: [lancar: number, kurangLancar: number, diragukan: number, macet: number];
}

export interface Profil {
  nama: string;
  alamat: string;
  desa: string;
  kecamatan: string;
  kabupaten: string;
  nomorPerdes: string;
  direktur: string;
  bendahara: string;
  pengawas: string;
  logo?: string;
  kebijakanTambahan?: string;
  pengungkapanLain?: string;
}

export interface AppData {
  versi: number;
  profil: Profil;
  mulaiPembukuan: ISODate;
  siap: boolean; // wizard selesai
  akunKustom: Account[];
  unit: Unit[];
  tempatUang: TempatUang[];
  kategori: Kategori[];
  transaksi: Transaksi[];
  aset: Aset[];
  barang: Barang[];
  stokOpname: StokOpname[];
  aturan: AturanADART[];
  tarifPiutang: TarifPiutang;
  /** periode terkunci sampai tanggal ini (inklusif) */
  terkunciSampai?: ISODate;
  /** tahun yang sudah tutup buku */
  tahunDitutup: number[];
  /** bulan yang sudah tutup bulan, 'YYYY-MM' */
  bulanDitutup: string[];
  riwayat: { waktu: string; aksi: string; detail: string }[];
  pin?: string; // hash
  /** jumlah angka PIN, untuk menampilkan titik yang pas di layar PIN */
  pinPanjang?: number;
  cadanganTerakhir?: string;
}
