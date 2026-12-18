import writeXlsxFile from 'write-excel-file/browser';
import type { Row } from '../engine/reports';
import { simpanDanBagikan } from '../data/files';

export interface LembarExcel {
  nama: string;
  rows?: Row[];
  tabel?: { kepala: string[]; baris: (string | number)[][] };
}

export async function buatExcel(judul: string, lembar: LembarExcel[], namaFile: string) {
  const sheets = lembar.map((l) => {
    const data: any[][] = [[{ value: judul, fontWeight: 'bold' }], [{ value: l.nama, fontWeight: 'bold' }], []];
    if (l.rows) {
      data.push([{ value: 'Uraian', fontWeight: 'bold' }, { value: 'Jumlah (Rp)', fontWeight: 'bold' }, { value: 'Pembanding (Rp)', fontWeight: 'bold' }]);
      for (const r of l.rows)
        data.push([
          { value: '  '.repeat(r.indent) + r.label, fontWeight: r.bold || r.total ? 'bold' : undefined },
          r.nilai === undefined ? null : { value: Math.round(r.nilai), type: Number, format: '#,##0;(#,##0)', fontWeight: r.bold || r.total ? 'bold' : undefined },
          r.banding === undefined ? null : { value: Math.round(r.banding), type: Number, format: '#,##0;(#,##0)' },
        ]);
    }
    if (l.tabel) {
      data.push(l.tabel.kepala.map((k) => ({ value: k, fontWeight: 'bold' })));
      for (const b of l.tabel.baris) data.push(b.map((c) => (typeof c === 'number' ? { value: c, type: Number, format: '#,##0;(#,##0)' } : { value: String(c) })));
    }
    return { sheet: l.nama.slice(0, 31).replace(/[\\/*?:[\]]/g, ' '), data, columns: [{ width: 60 }, { width: 18 }, { width: 18 }, { width: 18 }, { width: 18 }, { width: 18 }] };
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const blob = await (writeXlsxFile as any)(sheets).toBlob();
  await simpanDanBagikan(namaFile, blob, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
}

export async function buatCSV(kepala: string[], baris: (string | number)[][], namaFile: string) {
  const esc = (v: string | number) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const text = '\ufeff' + [kepala, ...baris].map((r) => r.map(esc).join(';')).join('\n');
  await simpanDanBagikan(namaFile, text, 'text/csv');
}
