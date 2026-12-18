/**
 * Membuat file template impor (.xlsx) berisi beberapa sheet beserta pilihan
 * dropdown (data validation) dari data BUM Desa ini.
 */
import writeXlsxFile from 'write-excel-file/browser';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import type { AppData } from '../engine/types';
import { KOLOM, SHEET, barisSaldoAwal, kategoriBolehImpor, pilihanAset } from '../engine/imporTemplate';
import { dayBefore, tglIndo } from '../engine/util';
import { PUSAT } from '../engine/types';

type Sel = { value?: string | number | Date; fontWeight?: 'bold'; color?: string; backgroundColor?: string; type?: unknown; format?: string; wrap?: boolean; span?: number };

const JUDUL = (v: string): Sel => ({ value: v, fontWeight: 'bold', backgroundColor: '#DDEFE6', color: '#0F4D39' });
const BARIS = 1000; // jumlah baris yang diberi pilihan dropdown

/** Daftar isian dropdown di sheet DAFTAR: [judul kolom, isi]. */
function daftar(d: AppData) {
  const units = d.unit.filter((u) => u.aktif);
  const pusat = units.find((u) => u.id === PUSAT)!;
  const bolehDiUnitMana = (k: (typeof d.kategori)[number]) => units.some((u) => kategoriBolehImpor(k, u)) || kategoriBolehImpor(k, pusat);
  const kat = (arah: 'masuk' | 'keluar') => d.kategori.filter((k) => k.arah === arah && bolehDiUnitMana(k)).map((k) => k.nama);
  return [
    ['Kategori uang masuk', kat('masuk')],
    ['Kategori uang keluar', kat('keluar')],
    ['Semua kategori', [...kat('masuk'), ...kat('keluar')]],
    ['Unit usaha', units.map((u) => u.nama)],
    ['Kas & rekening', d.tempatUang.filter((k) => k.aktif).map((k) => k.nama)],
    ['Jenis aset', pilihanAset().map((a) => a.label)],
    ['Piutang / Utang', ['Piutang', 'Utang']],
    ['Ya / Tidak', ['Ya', 'Tidak']],
  ] as [string, string[]][];
}

const kolomHuruf = (i: number) => String.fromCharCode(65 + i);

export async function buatTemplateImpor(d: AppData): Promise<Blob> {
  const ls = daftar(d);
  const ref = (judul: string) => {
    const i = ls.findIndex(([j]) => j === judul);
    const c = kolomHuruf(i);
    return `DAFTAR!$${c}$2:$${c}$${Math.max(2, ls[i][1].length + 1)}`;
  };
  const head = (k: readonly string[], satuan: Record<string, string> = {}) => k.map((x) => JUDUL(satuan[x] ? `${x} (${satuan[x]})` : x));
  const tglSA = dayBefore(d.mulaiPembukuan);

  // ----- sheet-sheet isian
  const bukuKas = [head(KOLOM.kas, { Penerimaan: 'Rp', Pengeluaran: 'Rp' })];
  const saldo = [
    [{ value: `Posisi keuangan per ${tglIndo(tglSA)}, sehari sebelum mulai pembukuan. Isi kolom Nilai saja, kosongkan yang tidak ada.`, color: '#555555' }],
    [],
    head(KOLOM.saldo, { Nilai: 'Rp' }),
    ...barisSaldoAwal(d).map((b) => [{ value: b.label }, {}]),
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
    t(`Isi saldo per ${tglIndo(tglSA)}. Saldo laba dihitung otomatis sebagai penyeimbang. Jangan ubah tulisan di kolom Pos.`),
    t('Jika BUM Desa baru berdiri, sheet ini dikosongkan saja.'),
    [],
    t('PIUTANG & UTANG · yang belum lunas per tanggal yang sama', true),
    t('Jenis: Piutang (orang lain berutang ke BUM Desa) atau Utang (BUM Desa berutang). Jangka panjang: Ya bila lebih dari 1 tahun.'),
    [],
    t('ASET TETAP · aset yang dimiliki sebelum mulai pembukuan', true),
    t('Akumulasi penyusutan boleh kosong, nanti dihitung otomatis dengan garis lurus. Masa manfaat boleh kosong (memakai standar Kepmendesa).'),
    [],
    t('BARANG & STOK · untuk unit dagang/produksi yang mencatat per barang', true),
    t('Stok awal hanya dipakai bila unit itu belum punya transaksi.'),
    [],
    t('Mengimpor saldo awal akan mengganti saldo awal yang sudah ada di aplikasi.'),
  ];

  const lebar = (w: number[]) => w.map((width) => ({ width }));
  const blob: Blob = await (writeXlsxFile as never as (s: unknown[]) => { toBlob: () => Promise<Blob> })([
    { sheet: SHEET.petunjuk, data: petunjuk, columns: lebar([14, 30, 14, 14, 16, 18, 14, 14]) },
    { sheet: SHEET.kas, data: bukuKas, columns: lebar([13, 40, 16, 16, 30, 24, 18, 20]), stickyRowsCount: 1 },
    { sheet: SHEET.saldo, data: saldo, columns: lebar([58, 20]), stickyRowsCount: 3 },
    { sheet: SHEET.piutang, data: piutang, columns: lebar([12, 28, 24, 16, 14, 16]), stickyRowsCount: 1 },
    { sheet: SHEET.aset, data: aset, columns: lebar([30, 36, 24, 14, 16, 24, 20]), stickyRowsCount: 1 },
    { sheet: SHEET.barang, data: barang, columns: lebar([24, 30, 10, 14, 12, 22]), stickyRowsCount: 1 },
    { sheet: SHEET.daftar, data: daftarData, columns: lebar(ls.map(() => 30)) },
  ]).toBlob();

  // ----- tambahkan dropdown: sheet ke-n (urutan di atas) → kolom → daftar
  const validasi: Record<number, [string, string][]> = {
    2: [['E', ref('Semua kategori')], ['F', ref('Unit usaha')], ['G', ref('Kas & rekening')]],
    4: [['A', ref('Piutang / Utang')], ['C', ref('Unit usaha')], ['F', ref('Ya / Tidak')]],
    5: [['B', ref('Jenis aset')], ['C', ref('Unit usaha')]],
    6: [['A', ref('Unit usaha')]],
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
      list.map(([col, f]) => `<dataValidation type="list" allowBlank="1" showErrorMessage="1" errorStyle="warning" errorTitle="Di luar daftar" error="Isian ini tidak ada di daftar. Aplikasi mungkin menolaknya saat impor." sqref="${col}2:${col}${BARIS}"><formula1>${f}</formula1></dataValidation>`).join('') +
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
