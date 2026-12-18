import { app, toast } from '../../lib/data/store.svelte';
import { arusKas, bukuBesar, jurnalUmum, labaRugi, neraca, neracaSaldo, perubahanEkuitas, type Period } from '../../lib/engine/reports';
import { calk } from '../../lib/engine/calk';
import { allAccounts, unitName } from '../../lib/engine/ledger';
import { isKas } from '../../lib/engine/coa';
import { LABEL_JENIS } from '../../lib/engine/transaksi';
import { dayBefore, endOfMonth, tglIndo, today, ym } from '../../lib/engine/util';
import { buatPDF, type BagianLaporan } from '../../lib/export/pdf';
import { buatCSV, buatExcel } from '../../lib/export/excel';

const now = today();

/** Pilihan periode & cakupan laporan; bertahan saat berpindah layar. */
export const lp = $state({
  preset: 'bulan' as 'bulan' | 'semester' | 'tahun' | 'bebas',
  bulan: ym(now),
  tahun: Number(now.slice(0, 4)),
  semester: Number(now.slice(5, 7)) <= 6 ? 1 : 2,
  dari: `${now.slice(0, 4)}-01-01`,
  sampai: now,
  scope: 'gabungan',
  ukuran: 'A4' as 'A4' | 'FOLIO',
  akunBB: '1.1.01.01',
});

export const LAP_RESMI = [
  { id: 'lr', nama: 'Laba Rugi', ket: 'Pendapatan, beban, dan laba', ikon: 'trending-up', tone: 'green' },
  { id: 'pe', nama: 'Perubahan Ekuitas', ket: 'Modal dan saldo laba', ikon: 'piggy-bank', tone: 'indigo' },
  { id: 'nr', nama: 'Posisi Keuangan', ket: 'Neraca: aset, kewajiban, ekuitas', ikon: 'scale', tone: 'blue' },
  { id: 'ak', nama: 'Arus Kas', ket: 'Metode langsung', ikon: 'droplets', tone: 'teal' },
  { id: 'calk', nama: 'Catatan atas Laporan Keuangan', ket: 'CaLK bagian A sampai E', ikon: 'file-text', tone: 'orange' },
] as const;
export const LAP_DETAIL = [
  { id: 'kas', nama: 'Buku Kas Harian', ikon: 'wallet' },
  { id: 'ju', nama: 'Jurnal Umum', ikon: 'book-open' },
  { id: 'bb', nama: 'Buku Besar', ikon: 'layers' },
  { id: 'ns', nama: 'Neraca Saldo', ikon: 'scale' },
  { id: 'jp', nama: 'Jurnal Penyesuaian', ikon: 'calculator' },
  { id: 'jt', nama: 'Jurnal Penutup', ikon: 'lock' },
] as const;
export const namaLaporan = (id: string) => [...LAP_RESMI, ...LAP_DETAIL].find((x) => x.id === id)?.nama ?? id;

export function periode(): Period {
  const d = app.data;
  let from: string, to: string;
  if (lp.preset === 'bulan') { from = `${lp.bulan}-01`; to = endOfMonth(lp.bulan); }
  else if (lp.preset === 'semester') { from = `${lp.tahun}-${lp.semester === 1 ? '01' : '07'}-01`; to = `${lp.tahun}-${lp.semester === 1 ? '06-30' : '12-31'}`; }
  else if (lp.preset === 'tahun') { from = `${lp.tahun}-01-01`; to = `${lp.tahun}-12-31`; }
  else { from = lp.dari; to = lp.sampai; }
  if (from < d.mulaiPembukuan) from = d.mulaiPembukuan;
  return { from, to, scope: lp.scope };
}

export const scopeName = () => (lp.scope === 'gabungan' ? 'Laporan Gabungan' : unitName(app.data, lp.scope));
export const periodeTeks = (p: Period) => `Untuk periode ${tglIndo(p.from)} s.d. ${tglIndo(p.to)}`;
export const tglBanding = (p: Period) => `${Number(p.to.slice(0, 4)) - 1}-12-31`;
export const adaBanding = (p: Period) => tglBanding(p) >= dayBefore(app.data.mulaiPembukuan);

export function kasHarian(p: Period): (string | number)[][] {
  return app.data.transaksi
    .filter((t) => !t.batal && t.tanggal >= p.from && t.tanggal <= p.to)
    .sort((a, b) => a.tanggal.localeCompare(b.tanggal))
    .map((t) => {
      const c = t.lines.filter((l) => isKas(l.akun) && (p.scope === 'gabungan' || l.unitId === p.scope)).reduce((s, l) => s + l.debit - l.kredit, 0);
      return [t.tanggal, t.nomor, t.keterangan, c > 0 ? c : '', c < 0 ? -c : ''] as (string | number)[];
    })
    .filter((r) => r[3] !== '' || r[4] !== '');
}

export function bagian(id: string, p: Period = periode()): BagianLaporan {
  const d = app.data;
  const pt = periodeTeks(p);
  const bd = tglBanding(p);
  const ada = adaBanding(p);
  if (id === 'lr') return { judul: 'Laporan Laba Rugi', periode: pt, rows: labaRugi(d, p).rows };
  if (id === 'pe') return { judul: 'Laporan Perubahan Ekuitas', periode: pt, rows: perubahanEkuitas(d, p).rows };
  if (id === 'nr') return { judul: 'Laporan Posisi Keuangan (Neraca)', periode: `Per ${tglIndo(p.to)}${ada ? ' dan ' + tglIndo(bd) : ''}`, rows: neraca(d, p.to, p.scope, ada ? bd : undefined).rows, banding: ada ? { kolom: p.to.slice(0, 4), kolomBanding: bd.slice(0, 4) } : undefined };
  if (id === 'ak') return { judul: 'Laporan Arus Kas', periode: pt + ' (metode langsung)', rows: arusKas(d, p).rows };
  if (id === 'calk') return { judul: 'Catatan atas Laporan Keuangan', periode: pt, calk: calk(d, p.from, p.to, p.scope) };
  if (id === 'ns') { const n = neracaSaldo(d, p.to, p.scope); return { judul: 'Neraca Saldo', periode: 'Per ' + tglIndo(p.to), tabel: { kepala: ['Kode', 'Nama akun', 'Debit', 'Kredit'], baris: [...n.rows.map((r) => [r.kode, r.nama, r.debit, r.kredit]), ['', 'JUMLAH', n.totalDebit, n.totalKredit]] } }; }
  if (id === 'bb') { const b = bukuBesar(d, lp.akunBB, p); return { judul: 'Buku Besar ' + lp.akunBB + ' ' + (allAccounts(d).find((a) => a.code === lp.akunBB)?.name ?? ''), periode: pt, tabel: { kepala: ['Tanggal', 'Bukti', 'Keterangan', 'Debit', 'Kredit', 'Saldo'], baris: [['', '', 'Saldo awal', '', '', b.awal], ...b.rows.map((r) => [r.tanggal, r.nomor, r.keterangan, r.debit, r.kredit, r.saldo])] } }; }
  if (id === 'kas') return { judul: 'Buku Kas Harian', periode: pt, tabel: { kepala: ['Tanggal', 'Bukti', 'Keterangan', 'Masuk', 'Keluar'], baris: kasHarian(p) } };
  const j = id === 'ju' ? jurnalUmum(d, p) : id === 'jp' ? jurnalUmum(d, p, ['penyesuaian', 'bagi_hasil']) : jurnalUmum(d, p, ['penutup']);
  return { judul: namaLaporan(id), periode: pt, tabel: { kepala: ['Tanggal', 'Bukti', 'Akun', 'Debit', 'Kredit'], baris: j.flatMap((x) => x.lines.map((l, i) => [i ? '' : x.tx.tanggal, i ? '' : x.tx.nomor, `${l.akun} ${l.nama}`, l.debit || '', l.kredit || ''])) } };
}

const fname = (s: string, p: Period) => `${(app.data.profil.nama || 'bumdesa').replace(/[^a-z0-9]+/gi, '-')}-${s}-${p.from}-${p.to}`;

export async function pdfSatu(id: string) {
  const p = periode();
  try { await buatPDF(app.data, scopeName(), [bagian(id, p)], fname(id, p) + '.pdf', lp.ukuran); } catch (e) { toast('Gagal membuat PDF: ' + (e as Error).message); }
}
export async function pdfPaket() {
  const p = periode();
  try { await buatPDF(app.data, scopeName(), ['lr', 'pe', 'nr', 'ak', 'calk'].map((id) => bagian(id, p)), fname('laporan-keuangan', p) + '.pdf', lp.ukuran); } catch (e) { toast('Gagal membuat PDF: ' + (e as Error).message); }
}
export async function excelPaket() {
  const p = periode();
  try {
    const ids = ['lr', 'pe', 'nr', 'ak', 'ns', 'ju'];
    await buatExcel(`${app.data.profil.nama} — ${scopeName()} — ${periodeTeks(p)}`, ids.map((id) => { const b = bagian(id, p); return { nama: b.judul, rows: b.rows, tabel: b.tabel }; }), fname('laporan', p) + '.xlsx');
  } catch (e) { toast('Gagal membuat Excel: ' + (e as Error).message); }
}
export async function csvJurnal() {
  const p = periode();
  const d = app.data;
  const j = jurnalUmum(d, p);
  try {
    await buatCSV(['Tanggal', 'Bukti', 'Jenis', 'Keterangan', 'Unit', 'Kode akun', 'Nama akun', 'Debit', 'Kredit'], j.flatMap((x) => x.lines.map((l) => [x.tx.tanggal, x.tx.nomor, LABEL_JENIS[x.tx.jenis], x.tx.keterangan, unitName(d, l.unitId), l.akun, l.nama, l.debit, l.kredit])), fname('jurnal', p) + '.csv');
  } catch (e) { toast('Gagal membuat CSV: ' + (e as Error).message); }
}
