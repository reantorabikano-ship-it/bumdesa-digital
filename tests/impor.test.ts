import { describe, expect, it } from 'vitest';
import { dataKosong, tambahUnit } from '../src/lib/engine/setup';
import { bacaBarisImpor, parseTanggal } from '../src/lib/engine/impor';
import { buatTx } from '../src/lib/engine/transaksi';
import { repostAll } from '../src/lib/engine/posting';
import { labaRugi } from '../src/lib/engine/reports';

describe('impor Excel', () => {
  it('membaca berbagai format tanggal', () => {
    expect(parseTanggal('2026-02-03')).toBe('2026-02-03');
    expect(parseTanggal('03/02/2026')).toBe('2026-02-03');
    expect(parseTanggal(new Date(Date.UTC(2026, 1, 3)))).toBe('2026-02-03');
    expect(parseTanggal(46056)).toBe('2026-02-03');
    expect(parseTanggal('31/02/2026')).toBeNull();
  });

  it('mengubah baris menjadi transaksi yang seimbang dan melaporkan baris salah', () => {
    const d = dataKosong();
    d.mulaiPembukuan = '2026-01-01';
    tambahUnit(d, { nama: 'Toko Desa', katalog: 'toko' });
    const masuk = d.kategori.find((k) => k.arah === 'masuk' && !k.khusus)!;
    const keluar = d.kategori.find((k) => k.arah === 'keluar' && !k.khusus)!;
    const rows = [
      ['Tanggal', 'Jenis', 'Kategori', 'Unit', 'Kas', 'Nominal', 'Keterangan', 'Pihak'],
      ['2026-01-05', 'Masuk', masuk.nama, 'Toko Desa', '', 200000, 'Jual', null],
      ['06/01/2026', 'keluar', keluar.nama.toUpperCase(), '', 'Kas Tunai', '50.000', '', null],
      ['2025-12-31', 'Masuk', masuk.nama, '', '', 1000, '', null],
      ['2026-01-07', 'Masuk', 'Tidak ada', '', '', 1000, '', null],
      [null, null, null, null, null, null, null, null],
    ];
    const h = bacaBarisImpor(d, rows);
    expect(h.filter((x) => x.tx)).toHaveLength(2);
    expect(h.filter((x) => x.error).map((x) => x.baris)).toEqual([4, 5]);
    for (const x of h.filter((x) => x.tx)) d.transaksi.push(buatTx(d, x.tx!));
    repostAll(d);
    for (const t of d.transaksi) expect(t.lines.reduce((s, l) => s + l.debit - l.kredit, 0)).toBe(0);
    expect(d.transaksi[1].nominal).toBe(50000);
    expect(labaRugi(d, { from: '2026-01-01', to: '2026-01-31', scope: 'gabungan' }).pendapatan).toBe(200000);
  });

  it('menolak file tanpa kolom wajib', () => {
    expect(() => bacaBarisImpor(dataKosong(), [['Tgl', 'Uang']])).toThrow(/Kolom wajib/);
  });
});

describe('buatTx', () => {
  it('kunci undefined tidak menimpa id dan nomor', () => {
    const d = dataKosong();
    const t = buatTx(d, { jenis: 'masuk', tanggal: '2026-01-02', id: undefined, nomor: undefined });
    expect(t.id).toBeTruthy();
    expect(t.nomor).toMatch(/^BKM\/2026\/0001$/);
  });
});
