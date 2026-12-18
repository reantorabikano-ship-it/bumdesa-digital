import type { AppData, JenisTransaksi, JournalLine, Transaksi } from './types';
import { PUSAT } from './types';
import { uid } from './util';

export const PREFIX: Record<JenisTransaksi, string> = {
  masuk: 'BKM',
  keluar: 'BKK',
  pindah: 'PK',
  jual_tempo: 'PJ',
  beli_tempo: 'PB',
  jual_aset: 'BKM',
  saldo_awal: 'SA',
  penyesuaian: 'JP',
  bagi_hasil: 'BH',
  penutup: 'JT',
  jurnal_umum: 'JU',
};

export const LABEL_JENIS: Record<JenisTransaksi, string> = {
  masuk: 'Uang masuk',
  keluar: 'Uang keluar',
  pindah: 'Pindah kas',
  jual_tempo: 'Penjualan tempo',
  beli_tempo: 'Pembelian tempo',
  jual_aset: 'Jual/lepas aset',
  saldo_awal: 'Saldo awal',
  penyesuaian: 'Penyesuaian',
  bagi_hasil: 'Bagi hasil',
  penutup: 'Jurnal penutup',
  jurnal_umum: 'Jurnal umum',
};

/** Nomor bukti berikutnya, berurut per jenis per tahun: BKM/2026/0001. */
export function nomorBerikut(data: AppData, jenis: JenisTransaksi, tanggal: string): string {
  const p = PREFIX[jenis];
  const y = tanggal.slice(0, 4);
  const re = new RegExp(`^${p}/${y}/(\\d+)$`);
  let max = 0;
  for (const t of data.transaksi) {
    const m = t.nomor.match(re);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `${p}/${y}/${String(max + 1).padStart(4, '0')}`;
}

export function buatTx(data: AppData, partial: Partial<Transaksi> & Pick<Transaksi, 'jenis' | 'tanggal'>): Transaksi {
  const now = new Date().toISOString();
  // buang kunci bernilai undefined agar tidak menimpa id/nomor bawaan
  partial = Object.fromEntries(Object.entries(partial).filter(([, v]) => v !== undefined)) as typeof partial;
  return {
    id: uid(),
    nomor: partial.nomor ?? nomorBerikut(data, partial.jenis, partial.tanggal),
    unitId: PUSAT,
    keterangan: '',
    nominal: 0,
    lines: [],
    dibuat: now,
    diubah: now,
    ...partial,
  };
}

export function txManual(data: AppData, jenis: JenisTransaksi, tanggal: string, keterangan: string, lines: JournalLine[], sumber?: string): Transaksi {
  const total = lines.reduce((s, l) => s + l.debit, 0);
  return buatTx(data, { jenis, tanggal, keterangan, lines, nominal: total, sumber });
}
