/**
 * Membuat file template impor (.xlsx) berisi beberapa sheet beserta pilihan
 * dropdown (data validation) dari data BUM Desa ini.
 */
import writeXlsxFile from 'write-excel-file/browser';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import type { AppData } from '../engine/types';
import { ATURAN_BARIS, FREKUENSI_LABEL, JENIS_KAS_LABEL, JENIS_UNIT_LAIN, KOLOM, POS_SA, PROFIL_BARIS, SHEET, STOK_LABEL, TUJUAN_LABEL, barisSaldoAwal3, kategoriBolehImpor, pilihanAset, pilihanJenisUnit } from '../engine/imporTemplate';
import { KATALOG_USAHA } from '../engine/catalog';
import { dayBefore, tglIndo } from '../engine/util';
import { PUSAT } from '../engine/types';

type Sel = { value?: string | number | Date; fontWeight?: 'bold'; color?: string; backgroundColor?: string; type?: unknown; format?: string; wrap?: boolean; span?: number };

const JUDUL = (v: string): Sel => ({ value: v, fontWeight: 'bold', backgroundColor: '#DDEFE6', color: '#0F4D39' });
const KET = (v: string): Sel => ({ value: v, color: '#555555' });
const BARIS = 1000; // jumlah baris yang diberi pilihan dropdown
const MAKS_UNIT = 60; // baris di sheet UNIT USAHA / KAS & REKENING yang dibaca dropdown

/** Daftar isian dropdown di sheet DAFTAR: [judul kolom, isi]. Unit dan kas dibaca langsung dari sheet-nya. */
function daftar(d: AppData) {
  const units = d.unit.filter((u) => u.aktif);
  const pusat = units.find((u) => u.id === PUSAT)!;
  const bolehDiUnitMana = (k: (typeof d.kategori)[number]) => units.some((u) => kategoriBolehImpor(k, u)) || kategoriBolehImpor(k, pusat);
  const kat = (arah: 'masuk' | 'keluar') => d.kategori.filter((k) => k.arah === arah && bolehDiUnitMana(k)).map((k) => k.nama);
  return [
    ['Semua kategori', [...kat('masuk'), ...kat('keluar')]],
    ['Jenis aset', pilihanAset().map((a) => a.label)],
    ['Piutang / Utang', ['Piutang', 'Utang']],
    ['Ya / Tidak', ['Ya', 'Tidak']],
    ['Jenis usaha', pilihanJenisUnit()],
    ['Cara catat stok', Object.values(STOK_LABEL)],
    ['Jenis kas', Object.values(JENIS_KAS_LABEL)],
    ['Tujuan pos laba', Object.values(TUJUAN_LABEL)],
    ['Laba dibagi', Object.values(FREKUENSI_LABEL)],
    ['Pos saldo awal', POS_SA.map((x) => x.label)],
  ] as [string, string[]][];
}

const kolomHuruf = (i: number) => String.fromCharCode(65 + i);
const tglDMY = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
/** Nama sheet di rumus: diberi tanda kutip; & di-escape karena masuk ke XML. */
const rumusSheet = (nama: string) => `'${nama.replace(/'/g, "''")}'`.replace(/&/g, '&amp;');

export async function buatTemplateImpor(d: AppData): Promise<Blob> {
  const ls = daftar(d);
  const ref = (judul: string) => {
    const i = ls.findIndex(([j]) => j === judul);
    const c = kolomHuruf(i);
    return `DAFTAR!$${c}$2:$${c}$${Math.max(2, ls[i][1].length + 1)}`;
  };
  const refUnit = `${rumusSheet(SHEET.unit)}!$A$2:$A$${MAKS_UNIT + 1}`;
  const refKas = `${rumusSheet(SHEET.rekening)}!$A$2:$A$${MAKS_UNIT + 1}`;
  const head = (k: readonly string[], satuan: Record<string, string> = {}) => k.map((x) => JUDUL(satuan[x] ? `${x} (${satuan[x]})` : x));
  const tglSA = dayBefore(d.mulaiPembukuan);
  const units = d.unit.filter((u) => u.aktif);
  const namaUnit = (id: string) => units.find((u) => u.id === id)?.nama ?? '';

  // ----- data dasar, terisi dari data aplikasi sekarang
  const profil: Sel[][] = [
    head(KOLOM.profil),
    ...PROFIL_BARIS.map(([k, l]) => [{ value: l, fontWeight: 'bold' as const }, { value: k === 'mulai' ? tglDMY(d.mulaiPembukuan) : (d.profil[k] ?? '') }]),
    [],
    [KET('Isi kolom Nilai. Yang dikosongkan tidak mengubah isian di aplikasi.')],
    [KET('Mulai pembukuan hanya bisa diubah selama belum ada transaksi. Format tanggal: 01/01/2026.')],
  ];
  const unitSheet: Sel[][] = [
    head(KOLOM.unit),
    ...units.map((u) => [
      { value: u.nama },
      { value: u.id === PUSAT ? '(kantor pusat)' : (KATALOG_USAHA.find((k) => k.key === u.katalog)?.nama ?? JENIS_UNIT_LAIN.find((j) => j.sifat === u.sifat)?.nama ?? '') },
      { value: u.sifat === 'dagang' || u.sifat === 'produksi' ? STOK_LABEL[u.modeStok] : '' },
    ]),
  ];
  const kasSheet: Sel[][] = [
    head(KOLOM.rekening),
    ...d.tempatUang.filter((k) => k.aktif).map((k) => [{ value: k.nama }, { value: JENIS_KAS_LABEL[k.jenis] }, { value: k.noRekening ?? '' }, { value: namaUnit(k.unitId) }]),
  ];
  const at = [...d.aturan].sort((a, b) => b.berlakuMulai.localeCompare(a.berlakuMulai))[0];
  const aturan: Sel[][] = [
    [{ value: ATURAN_BARIS[0], fontWeight: 'bold' }, { value: at?.nomorDokumen ?? '' }],
    [{ value: ATURAN_BARIS[1], fontWeight: 'bold' }, { value: tglDMY(at?.berlakuMulai ?? d.mulaiPembukuan) }],
    [{ value: ATURAN_BARIS[2], fontWeight: 'bold' }, { value: FREKUENSI_LABEL[at?.frekuensi ?? 'tahunan'] }],
    [{ value: ATURAN_BARIS[3], fontWeight: 'bold' }, { value: at ? (at.tutupRugiDulu ? 'Ya' : 'Tidak') : 'Ya' }],
    [],
    head(KOLOM.aturanPos, { Persen: '%' }),
    ...(at?.pos ?? []).map((x) => [{ value: x.nama }, { value: TUJUAN_LABEL[x.tujuan] }, { value: x.persen, type: Number }]),
  ];

  // ----- sheet-sheet isian
  const bukuKas = [head(KOLOM.kas, { Penerimaan: 'Rp', Pengeluaran: 'Rp' })];
  const saldo: Sel[][] = [
    [KET(`Posisi keuangan per ${tglIndo(tglSA)}, sehari sebelum mulai pembukuan. Isi kolom Nilai saja, kosongkan yang tidak ada.`)],
    [],
    head(KOLOM.saldo, { Nilai: 'Rp' }),
    ...barisSaldoAwal3(d).map(([pos, siapa]) => [{ value: pos }, { value: siapa }, {}]),
  ];
  const piutang = [head(KOLOM.piutang, { Jumlah: 'Rp' })];
  const aset = [head(KOLOM.aset, { 'Harga beli': 'Rp', 'Akumulasi penyusutan': 'Rp, boleh kosong' })];
  const barang = [head(KOLOM.barang, { 'Harga jual': 'Rp', 'Harga beli per satuan': 'Rp' })];

  const maks = Math.max(...ls.map(([, v]) => v.length));
  const daftarData = [ls.map(([j]) => JUDUL(j)), ...Array.from({ length: maks }, (_, r) => ls.map(([, v]) => (v[r] !== undefined ? { value: v[r] } : {})))];

  const contohKas = [
    ['Tanggal', 'Uraian', 'Penerimaan', 'Pengeluaran', 'Kategori', 'Unit', 'Kas', 'Pihak'],
    ['05/01/2026', 'Penjualan harian', '1.250.000', '', '(boleh kosong)', '', '', ''],
    ['06/01/2026', 'Token listrik kantor', '', '200.000', '', 'Kantor Pusat', 'Kas Tunai', ''],
  ];
  const t = (v: string, bold = false): Sel[] => [{ value: v, ...(bold ? { fontWeight: 'bold' as const } : {}) }];
  const petunjuk: Sel[][] = [
    [{ value: 'Template Impor BUM Desa Digital', fontWeight: 'bold' }],
    t(`Untuk ${d.profil.nama || 'BUM Desa'} · mulai pembukuan ${tglIndo(d.mulaiPembukuan)}`),
    [],
    t('Cara pakai', true),
    t('1. Isi sheet yang Anda perlukan saja. Sheet yang kosong akan dilewati.'),
    t('2. Salin-tempel dari buku kas atau Excel lama ke kolom yang sesuai. Jangan ubah baris judul.'),
    t('3. Simpan file, lalu di aplikasi buka Lainnya › Impor dari Excel › Pilih file.'),
    t('4. Aplikasi menampilkan ringkasan dan baris yang perlu diperbaiki sebelum menyimpan.'),
    t('5. File yang sama boleh diimpor lagi setelah diperbaiki. Unit dan kas yang sudah ada tidak dibuat dua kali.'),
    [],
    t('PROFIL · identitas BUM Desa', true),
    t('Isi kolom Nilai. Sel yang dikosongkan tidak menghapus isian yang sudah ada di aplikasi.'),
    [],
    t('UNIT USAHA · semua unit usaha', true),
    t('Satu baris satu unit. Jenis usaha dipilih dari daftar; aplikasi memasang akun pendapatan sesuai Kepmendesa.'),
    t('Cara catat stok untuk unit dagang/produksi: Stok opname (hitung sisa stok tiap tutup bulan) atau Per barang.'),
    t('Unit yang ditulis di sini langsung muncul sebagai pilihan Unit di sheet lain.'),
    [],
    t('KAS & REKENING · tempat uang BUM Desa', true),
    t('Nama diisi nama tempat uang (mis. Kas Tunai, BRI Unit Toko), bukan angka saldo. Saldonya diisi di sheet SALDO AWAL.'),
    [],
    t('ATURAN AD-ART · pembagian laba', true),
    t('Total Persen harus 100. Kosongkan tabel bila belum ada aturan.'),
    [],
    t('BUKU KAS · transaksi sejak tanggal mulai pembukuan', true),
    t('Satu baris satu transaksi. Isi Penerimaan ATAU Pengeluaran, jangan keduanya.'),
    t('Kategori, Unit, dan Kas boleh dikosongkan. Kategori ditebak dari Uraian (mis. "token listrik" → Listrik), Kas memakai Kas Tunai.'),
    t('Baris "Saldo", "Jumlah", atau "Total" dari buku kas lama otomatis dilewati.'),
    t('Tanggal boleh 05/01/2026, 2026-01-05, atau 5 Jan 2026.'),
    t('Pihak wajib untuk pelunasan piutang dan bayar utang (nama pelanggan/pemasok).'),
    ...contohKas.map((r, i) => r.map((v) => ({ value: v, ...(i === 0 ? { fontWeight: 'bold' as const } : { color: '#555555' }) }))),
    [],
    t('SALDO AWAL · posisi sebelum memakai aplikasi', true),
    t(`Isi saldo per ${tglIndo(tglSA)}. Saldo laba dihitung otomatis sebagai penyeimbang.`),
    t('Kolom Kas / Unit diisi nama kas (untuk Uang) atau nama unit (untuk Persediaan), sesuai sheet UNIT USAHA dan KAS & REKENING. Boleh tambah baris.'),
    t('Jika BUM Desa baru berdiri, sheet ini dikosongkan saja.'),
    [],
    t('PIUTANG & UTANG · yang belum lunas per tanggal yang sama', true),
    t('Jenis: Piutang (orang lain berutang ke BUM Desa) atau Utang (BUM Desa berutang). Jangka panjang: Ya bila lebih dari 1 tahun.'),
    [],
    t('ASET TETAP · aset yang dimiliki sebelum mulai pembukuan', true),
    t('Akumulasi penyusutan boleh kosong, nanti dihitung otomatis dengan garis lurus. Masa manfaat boleh kosong (memakai standar Kepmendesa).'),
    [],
    t('BARANG & STOK · untuk unit yang mencatat per barang', true),
    t('Stok awal hanya dipakai bila unit itu belum punya transaksi.'),
    [],
    t('Mengimpor saldo awal akan mengganti saldo awal yang sudah ada di aplikasi.'),
  ];

  const lebar = (w: number[]) => w.map((width) => ({ width }));
  // urutan sheet = nomor file sheetN.xml di bawah
  const sheets = [
    { sheet: SHEET.petunjuk, data: petunjuk, columns: lebar([14, 30, 14, 14, 16, 18, 14, 14]) },
    { sheet: SHEET.profil, data: profil, columns: lebar([30, 44]), stickyRowsCount: 1 },
    { sheet: SHEET.unit, data: unitSheet, columns: lebar([30, 40, 18]), stickyRowsCount: 1 },
    { sheet: SHEET.rekening, data: kasSheet, columns: lebar([28, 18, 22, 28]), stickyRowsCount: 1 },
    { sheet: SHEET.aturan, data: aturan, columns: lebar([30, 30, 12]) },
    { sheet: SHEET.kas, data: bukuKas, columns: lebar([13, 40, 16, 16, 30, 24, 18, 20]), stickyRowsCount: 1 },
    { sheet: SHEET.saldo, data: saldo, columns: lebar([32, 30, 18]), stickyRowsCount: 3 },
    { sheet: SHEET.piutang, data: piutang, columns: lebar([12, 28, 24, 16, 14, 16]), stickyRowsCount: 1 },
    { sheet: SHEET.aset, data: aset, columns: lebar([30, 36, 24, 14, 16, 24, 20]), stickyRowsCount: 1 },
    { sheet: SHEET.barang, data: barang, columns: lebar([24, 30, 10, 14, 12, 22]), stickyRowsCount: 1 },
    { sheet: SHEET.daftar, data: daftarData, columns: lebar(ls.map(() => 30)) },
  ];
  const no = (nama: string) => sheets.findIndex((x) => x.sheet === nama) + 1;
  const blob: Blob = await (writeXlsxFile as never as (s: unknown[]) => { toBlob: () => Promise<Blob> })(sheets).toBlob();

  // ----- dropdown: nomor sheet → [rentang sel, sumber daftar]
  const r = (c: string, dari = 2, sampai = BARIS) => `${c}${dari}:${c}${sampai}`;
  const validasi: Record<number, [string, string][]> = {
    [no(SHEET.unit)]: [[r('B', 2, MAKS_UNIT + 1), ref('Jenis usaha')], [r('C', 2, MAKS_UNIT + 1), ref('Cara catat stok')]],
    [no(SHEET.rekening)]: [[r('B', 2, MAKS_UNIT + 1), ref('Jenis kas')], [r('D', 2, MAKS_UNIT + 1), refUnit]],
    [no(SHEET.aturan)]: [['B3', ref('Laba dibagi')], ['B4', ref('Ya / Tidak')], [r('B', 7, 40), ref('Tujuan pos laba')]],
    [no(SHEET.kas)]: [[r('E'), ref('Semua kategori')], [r('F'), refUnit], [r('G'), refKas]],
    [no(SHEET.saldo)]: [[r('A', 4, 300), ref('Pos saldo awal')]],
    [no(SHEET.piutang)]: [[r('A'), ref('Piutang / Utang')], [r('C'), refUnit], [r('F'), ref('Ya / Tidak')]],
    [no(SHEET.aset)]: [[r('B'), ref('Jenis aset')], [r('C'), refUnit]],
    [no(SHEET.barang)]: [[r('A'), refUnit]],
  };
  return tambahDropdown(blob, validasi);
}

async function tambahDropdown(blob: Blob, validasi: Record<number, [string, string][]>): Promise<Blob> {
  const files = unzipSync(new Uint8Array(await blob.arrayBuffer()));
  for (const [n, list] of Object.entries(validasi)) {
    const path = `xl/worksheets/sheet${n}.xml`;
    if (!files[path]) continue;
    let xml = strFromU8(files[path]);
    const dv =
      `<dataValidations count="${list.length}">` +
      list.map(([col, f]) => `<dataValidation type="list" allowBlank="1" showErrorMessage="1" errorStyle="warning" errorTitle="Di luar daftar" error="Isian ini tidak ada di daftar. Aplikasi mungkin menolaknya saat impor." sqref="${col}"><formula1>${f}</formula1></dataValidation>`).join('') +
      `</dataValidations>`;
    // urutan elemen OOXML: ... sheetData, (mergeCells), (conditionalFormatting), dataValidations, ... pageMargins
    const setelah = xml.lastIndexOf('</mergeCells>') >= 0 ? '</mergeCells>' : '</sheetData>';
    const i = xml.lastIndexOf(setelah);
    if (i < 0) continue;
    xml = xml.slice(0, i + setelah.length) + dv + xml.slice(i + setelah.length);
    files[path] = strToU8(xml);
  }
  return new Blob([zipSync(files)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
