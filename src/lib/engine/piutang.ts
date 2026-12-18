import { ACC } from './coa';
import type { AppData, ISODate } from './types';
import { daysBetween } from './util';

export interface TagihanTerbuka {
  pihak: string;
  unitId: string;
  tanggal: ISODate;
  jatuhTempo: ISODate;
  nomor: string;
  sisa: number;
}

/**
 * Daftar tagihan terbuka per pihak (FIFO: pelunasan menutup tagihan terlama).
 * akun: 1.1.03.01 (piutang usaha, saldo debit) atau 2.1.01.01 (utang usaha, saldo kredit).
 */
export function tagihanTerbuka(data: AppData, akun: string, sampai: ISODate): TagihanTerbuka[] {
  const debitNormal = akun.startsWith('1.');
  const perPihak = new Map<string, { open: TagihanTerbuka[]; bayar: number }>();
  const txs = data.transaksi
    .filter((t) => !t.batal && t.tanggal <= sampai)
    .sort((a, b) => (a.tanggal === b.tanggal ? a.dibuat.localeCompare(b.dibuat) : a.tanggal.localeCompare(b.tanggal)));
  for (const t of txs) {
    for (const l of t.lines) {
      if (l.akun !== akun) continue;
      const key = `${l.unitId}|${(l.pihak ?? 'Tanpa nama').trim().toLowerCase()}`;
      const rec = perPihak.get(key) ?? { open: [], bayar: 0 };
      const tambah = debitNormal ? l.debit - l.kredit : l.kredit - l.debit;
      if (tambah > 0) rec.open.push({ pihak: l.pihak ?? 'Tanpa nama', unitId: l.unitId, tanggal: t.tanggal, jatuhTempo: l.jatuhTempo ?? t.jatuhTempo ?? t.tanggal, nomor: t.nomor, sisa: tambah });
      else rec.bayar += -tambah;
      // terapkan pembayaran ke tagihan terlama
      while (rec.bayar > 0 && rec.open.length) {
        const o = rec.open[0];
        const pakai = Math.min(o.sisa, rec.bayar);
        o.sisa -= pakai;
        rec.bayar -= pakai;
        if (o.sisa <= 0) rec.open.shift();
      }
      perPihak.set(key, rec);
    }
  }
  return [...perPihak.values()].flatMap((r) => r.open).filter((o) => o.sisa > 0);
}

export type Kualitas = 'lancar' | 'kurang_lancar' | 'diragukan' | 'macet';

export function kualitas(data: AppData, jatuhTempo: ISODate, per: ISODate): Kualitas {
  const lewat = daysBetween(jatuhTempo, per);
  const t = data.tarifPiutang;
  if (lewat <= t.lancarHari) return 'lancar';
  if (lewat <= t.kurangLancarHari) return 'kurang_lancar';
  if (lewat <= t.diragukanHari) return 'diragukan';
  return 'macet';
}

export const LABEL_KUALITAS: Record<Kualitas, string> = {
  lancar: 'Lancar',
  kurang_lancar: 'Kurang lancar',
  diragukan: 'Diragukan',
  macet: 'Macet',
};

/** Penyisihan piutang tak tertagih yang dibutuhkan per unit (Bab II.D.4: 0,5% / 10% / 50% / 100%). */
export function penyisihanDibutuhkan(data: AppData, per: ISODate): Map<string, number> {
  const idx: Record<Kualitas, number> = { lancar: 0, kurang_lancar: 1, diragukan: 2, macet: 3 };
  const out = new Map<string, number>();
  for (const o of tagihanTerbuka(data, ACC.PIUTANG_USAHA, per)) {
    const p = data.tarifPiutang.persen[idx[kualitas(data, o.jatuhTempo, per)]];
    out.set(o.unitId, (out.get(o.unitId) ?? 0) + (o.sisa * p) / 100);
  }
  for (const [k, v] of out) out.set(k, Math.round(v));
  return out;
}
