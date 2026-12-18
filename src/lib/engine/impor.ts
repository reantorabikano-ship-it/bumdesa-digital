import type { AppData, Kategori, Transaksi } from './types';
import { terkunci } from './closing';
import { parseRupiah, toISO } from './util';

/** Kolom template impor (urutan di sheet TRANSAKSI). */
export const KOLOM_IMPOR = ['Tanggal', 'Jenis', 'Kategori', 'Unit', 'Kas', 'Nominal', 'Keterangan', 'Pihak'] as const;

/** Kategori yang aman diimpor massal (tidak butuh rincian barang/aset/bunga). */
export const KHUSUS_BOLEH: (Kategori['khusus'] | undefined)[] = [undefined, 'pelunasan_piutang', 'bayar_utang', 'setor_bagi_hasil'];

export interface BarisImpor {
  baris: number;
  tx?: Partial<Transaksi> & Pick<Transaksi, 'jenis' | 'tanggal'>;
  error?: string;
}

type Sel = string | number | boolean | Date | null | undefined;

const norm = (s: Sel) => String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ');

/** Terima Date, angka serial Excel, "dd/mm/yyyy", "dd-mm-yyyy", atau "yyyy-mm-dd". */
export function parseTanggal(v: Sel): string | null {
  if (v instanceof Date && !isNaN(v.getTime())) return v.getUTCHours() === 0 ? v.toISOString().slice(0, 10) : toISO(v);
  if (typeof v === 'number' && v > 20000 && v < 80000) {
    const ms = Date.UTC(1899, 11, 30) + Math.round(v) * 86400000;
    return new Date(ms).toISOString().slice(0, 10);
  }
  const s = String(v ?? '').trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return valid(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (m) return valid(+m[3], +m[2], +m[1]);
  return null;
}
function valid(y: number, mo: number, d: number): string | null {
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return dt.toISOString().slice(0, 10);
}

function cariNama<T extends { nama: string }>(list: T[], v: Sel): T | undefined {
  const n = norm(v);
  if (!n) return undefined;
  return list.find((x) => norm(x.nama) === n) ?? list.find((x) => norm(x.nama).startsWith(n));
}

/**
 * Ubah baris sheet menjadi draf transaksi. Baris pertama harus judul kolom.
 * Tidak mengubah data; kesalahan dilaporkan per baris.
 */
export function bacaBarisImpor(d: AppData, rows: Sel[][]): BarisImpor[] {
  if (!rows.length) return [];
  const head = rows[0].map(norm);
  const col = (nama: string) => head.indexOf(nama.toLowerCase());
  const idx = Object.fromEntries(KOLOM_IMPOR.map((k) => [k, col(k)])) as Record<(typeof KOLOM_IMPOR)[number], number>;
  const wajib = ['Tanggal', 'Jenis', 'Kategori', 'Nominal'] as const;
  const kurang = wajib.filter((k) => idx[k] < 0);
  if (kurang.length) throw new Error('Kolom wajib tidak ditemukan: ' + kurang.join(', ') + '. Gunakan template dari aplikasi.');

  const units = d.unit.filter((u) => u.aktif);
  const kasList = d.tempatUang.filter((k) => k.aktif);
  const out: BarisImpor[] = [];
  rows.slice(1).forEach((r, i) => {
    const baris = i + 2;
    const get = (k: (typeof KOLOM_IMPOR)[number]) => (idx[k] >= 0 ? r[idx[k]] : null);
    if (r.every((c) => c === null || c === undefined || String(c).trim() === '')) return;
    try {
      const tanggal = parseTanggal(get('Tanggal'));
      if (!tanggal) throw new Error('Tanggal tidak terbaca');
      if (tanggal < d.mulaiPembukuan) throw new Error('Tanggal sebelum mulai pembukuan');
      if (terkunci(d, tanggal)) throw new Error('Periode sudah ditutup');
      const j = norm(get('Jenis'));
      const jenis = j.startsWith('m') ? 'masuk' : j.startsWith('k') ? 'keluar' : null;
      if (!jenis) throw new Error('Jenis harus "Masuk" atau "Keluar"');
      const kat = cariNama(d.kategori.filter((k) => k.aktif && k.arah === jenis), get('Kategori'));
      if (!kat) throw new Error(`Kategori "${get('Kategori') ?? ''}" tidak ada untuk uang ${jenis}`);
      if (!KHUSUS_BOLEH.includes(kat.khusus)) throw new Error(`Kategori "${kat.nama}" butuh rincian, catat lewat menu Catat`);
      const unit = get('Unit') ? cariNama(units, get('Unit')) : units[0];
      if (!unit) throw new Error(`Unit "${get('Unit')}" tidak ditemukan`);
      const kas = get('Kas') ? cariNama(kasList, get('Kas')) : kasList.find((k) => k.jenis === 'tunai') ?? kasList[0];
      if (!kas) throw new Error(`Kas "${get('Kas')}" tidak ditemukan`);
      const nominal = parseRupiah(get('Nominal') as string | number);
      if (nominal <= 0) throw new Error('Nominal harus lebih dari 0');
      const pihak = String(get('Pihak') ?? '').trim() || undefined;
      if ((kat.khusus === 'pelunasan_piutang' || kat.khusus === 'bayar_utang') && !pihak) throw new Error('Kolom Pihak wajib untuk pelunasan piutang/utang');
      const akunLawan = kat.akun === 'PENDAPATAN_UNIT' ? unit.akunPendapatan ?? '7.1.99.99' : kat.akun;
      out.push({
        baris,
        tx: { jenis, tanggal, unitId: unit.id, kasId: kas.id, kategoriId: kat.id, akunLawan, nominal, pihak, keterangan: String(get('Keterangan') ?? '').trim() || kat.nama, sumber: 'impor' },
      });
    } catch (e) {
      out.push({ baris, error: (e as Error).message });
    }
  });
  return out;
}
