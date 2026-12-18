/* eslint-disable @typescript-eslint/no-explicit-any */
import pdfMake from 'pdfmake/build/pdfmake';
import vfs from 'pdfmake/build/vfs_fonts';
import type { Row } from '../engine/reports';
import type { AppData, Transaksi } from '../engine/types';
import type { SeksiCalk } from '../engine/calk';
import { rupiah, tglIndo, today } from '../engine/util';
import { unitName } from '../engine/ledger';
import { simpanDanBagikan } from '../data/files';

(pdfMake as any).addVirtualFileSystem?.(vfs);
if (!(pdfMake as any).vfs) (pdfMake as any).vfs = vfs;

export interface BagianLaporan {
  judul: string;
  periode: string;
  rows?: Row[];
  banding?: { kolom: string; kolomBanding: string };
  tabel?: { kepala: string[]; baris: (string | number)[][]; lebar?: (string | number)[] };
  calk?: SeksiCalk[];
}

function kop(d: AppData, scopeName: string): any[] {
  const p = d.profil;
  return [
    { text: p.nama || 'BUM Desa', style: 'kop' },
    { text: scopeName.toUpperCase(), alignment: 'center', bold: true, fontSize: 10 },
    { text: [p.alamat, p.desa && 'Desa ' + p.desa, p.kecamatan && 'Kec. ' + p.kecamatan, p.kabupaten && 'Kab. ' + p.kabupaten].filter(Boolean).join(', '), alignment: 'center', fontSize: 9, margin: [0, 0, 0, 4] },
    { canvas: [{ type: 'line', x1: 0, y1: 0, x2: 515, y2: 0, lineWidth: 1.2 }], margin: [0, 0, 0, 8] },
  ];
}

function tandaTangan(d: AppData): any {
  return {
    margin: [0, 24, 0, 0],
    unbreakable: true,
    columns: [
      { width: '*', alignment: 'center', stack: [{ text: 'Mengetahui,\nDirektur', fontSize: 9 }, { text: '\n\n\n' }, { text: d.profil.direktur || '(.............................)', bold: true, decoration: 'underline', fontSize: 9 }] },
      { width: '*', alignment: 'center', stack: [{ text: `${d.profil.desa || ''}, ${tglIndo(today())}\nBendahara`, fontSize: 9 }, { text: '\n\n\n' }, { text: d.profil.bendahara || '(.............................)', bold: true, decoration: 'underline', fontSize: 9 }] },
    ],
  };
}

function rowsTable(rows: Row[], banding?: BagianLaporan['banding']): any {
  const body: any[] = [[{ text: 'Uraian', style: 'th' }, { text: banding?.kolom ?? 'Jumlah (Rp)', style: 'th', alignment: 'right' }, ...(banding ? [{ text: banding.kolomBanding, style: 'th', alignment: 'right' }] : [])]];
  for (const r of rows) {
    const style = { bold: !!r.bold || !!r.total, fontSize: 9 };
    body.push([
      { text: r.label, margin: [r.indent * 10, 0, 0, 0], ...style },
      { text: r.nilai === undefined ? '' : rupiah(r.nilai, false), alignment: 'right', ...style },
      ...(banding ? [{ text: r.banding === undefined ? '' : rupiah(r.banding, false), alignment: 'right', ...style }] : []),
    ]);
  }
  return { table: { headerRows: 1, widths: banding ? ['*', 90, 90] : ['*', 110], body }, layout: 'lightHorizontalLines' };
}

function bagianContent(d: AppData, scopeName: string, b: BagianLaporan, pageBreak: boolean): any[] {
  const out: any[] = [...kop(d, scopeName)];
  if (pageBreak) out[0] = { ...out[0], pageBreak: 'before' };
  out.push({ text: b.judul.toUpperCase(), style: 'judul' }, { text: b.periode, alignment: 'center', fontSize: 9, margin: [0, 0, 0, 10] });
  if (b.rows) out.push(rowsTable(b.rows, b.banding));
  if (b.tabel) {
    out.push({
      table: { headerRows: 1, widths: b.tabel.lebar ?? b.tabel.kepala.map((_, i) => (i === 0 ? '*' : 'auto')), body: [b.tabel.kepala.map((k) => ({ text: k, style: 'th' })), ...b.tabel.baris.map((r) => r.map((c) => ({ text: typeof c === 'number' ? rupiah(c, false) : String(c), fontSize: 8, alignment: typeof c === 'number' ? 'right' : 'left' })))] },
      layout: 'lightHorizontalLines',
    });
  }
  if (b.calk) {
    for (const s of b.calk) {
      out.push({ text: s.judul, bold: true, fontSize: 10, margin: [0, 8, 0, 4] });
      for (const p of s.paragraf ?? []) out.push({ text: p, fontSize: 9, alignment: 'justify', margin: [0, 0, 0, 4] });
      if (s.tabel && s.tabel.baris.length) out.push({ table: { headerRows: 1, widths: s.tabel.kepala.map((_, i) => (i === 0 ? '*' : 'auto')), body: [s.tabel.kepala.map((k) => ({ text: k, style: 'th' })), ...s.tabel.baris.map((r) => r.map((c, i) => ({ text: String(c), fontSize: 8, alignment: i > 0 && /^\(?Rp/.test(String(c)) ? 'right' : 'left' })))] }, layout: 'lightHorizontalLines', margin: [0, 0, 0, 6] });
    }
  }
  out.push(tandaTangan(d));
  return out;
}

export async function buatPDF(d: AppData, scopeName: string, bagian: BagianLaporan[], namaFile: string, ukuran: 'A4' | 'FOLIO' = 'A4') {
  const doc: any = {
    pageSize: ukuran === 'FOLIO' ? { width: 609.4, height: 935.4 } : 'A4',
    pageMargins: [40, 36, 40, 40],
    content: bagian.flatMap((b, i) => bagianContent(d, scopeName, b, i > 0)),
    footer: (cur: number, total: number) => ({ text: `${d.profil.nama} · halaman ${cur} dari ${total} · dibuat dengan BUM Desa Digital`, alignment: 'center', fontSize: 7, color: '#777' }),
    styles: {
      kop: { fontSize: 14, bold: true, alignment: 'center' },
      judul: { fontSize: 12, bold: true, alignment: 'center' },
      th: { bold: true, fontSize: 9, fillColor: '#eef3f0' },
    },
    defaultStyle: { font: 'Roboto', fontSize: 9 },
  };
  const pdf = (pdfMake as any).createPdf(doc);
  const blob: Blob = await new Promise((resolve, reject) => {
    try {
      const r = pdf.getBlob((b: Blob) => resolve(b));
      if (r && typeof r.then === 'function') r.then(resolve, reject);
    } catch (e) { reject(e); }
  });
  await simpanDanBagikan(namaFile, blob, 'application/pdf');
}

export async function kuitansiPDF(d: AppData, tx: Transaksi) {
  const bagian: BagianLaporan = {
    judul: tx.jenis === 'masuk' ? 'Bukti Kas Masuk' : 'Bukti Kas Keluar',
    periode: `Nomor ${tx.nomor} · ${tglIndo(tx.tanggal)}`,
    tabel: { kepala: ['Uraian', 'Keterangan'], baris: [['Unit', unitName(d, tx.unitId)], ['Keterangan', tx.keterangan], ...(tx.pihak ? [['Pihak', tx.pihak]] : []), ['Jumlah', rupiah(tx.nominal)]] },
  };
  await buatPDF(d, unitName(d, tx.unitId), [bagian], `${tx.nomor.replace(/\//g, '-')}.pdf`);
}
