import { ACC, isIncomeStatement } from './coa';
import { jurnalSusut } from './aset';
import { netByAccount, sumPrefix } from './ledger';
import { penyisihanDibutuhkan } from './piutang';
import { addRK, repostAll } from './posting';
import { labaRugi } from './reports';
import { txManual } from './transaksi';
import type { AppData, AturanADART, ISODate, JournalLine, Transaksi } from './types';
import { PUSAT } from './types';
import { addMonths, dayBefore, endOfMonth, ym } from './util';

const HPP_UNTUK: Record<string, string> = {
  '1.1.05.01': ACC.HPP_DAGANG,
  '1.1.05.02': ACC.HPP_JADI,
  '1.1.05.03': ACC.HPP_JADI,
  '1.1.05.04': ACC.HPP_JADI,
};

export interface Kekurangan {
  unitId: string;
  akun: string;
  pesan: string;
}

/** Unit dengan mode stok opname yang masih punya saldo persediaan tetapi belum diisi stok opname bulan ini. */
export function opnameBelumDiisi(data: AppData, bulan: string): Kekurangan[] {
  const eom = endOfMonth(bulan);
  const out: Kekurangan[] = [];
  for (const u of data.unit) {
    if (!u.aktif || u.modeStok !== 'opname' || (u.sifat !== 'dagang' && u.sifat !== 'produksi')) continue;
    const net = netByAccount(data, { to: eom, scope: u.id });
    for (const akun of Object.keys(HPP_UNTUK)) {
      const ada = data.stokOpname.some((s) => s.unitId === u.id && s.akun === akun && s.tanggal === eom);
      const pernahDipakai = data.transaksi.some((t) => !t.batal && t.tanggal <= eom && t.lines.some((l) => l.unitId === u.id && l.akun === akun));
      if (!ada && pernahDipakai && (net.get(akun) ?? 0) !== 0) out.push({ unitId: u.id, akun, pesan: `Stok opname ${u.nama} belum diisi` });
    }
  }
  return out;
}

function hapusOtomatis(data: AppData, sumberPrefix: string) {
  data.transaksi = data.transaksi.filter((t) => !(t.sumber && t.sumber.startsWith(sumberPrefix)));
}

/** Pembagian laba sesuai Aturan AD/ART yang berlaku. */
export function aturanBerlaku(data: AppData, per: ISODate): AturanADART | undefined {
  return [...data.aturan].filter((a) => a.berlakuMulai <= per).sort((a, b) => b.berlakuMulai.localeCompare(a.berlakuMulai))[0];
}

export interface HasilBagi {
  laba: number;
  dasar: number;
  pos: { nama: string; tujuan: string; persen: number; jumlah: number }[];
}

export function hitungBagiHasil(data: AppData, from: ISODate, to: ISODate, aturan: AturanADART): HasilBagi {
  const lr = labaRugi(data, { from, to, scope: 'gabungan' });
  const laba = lr.labaSebelumBagiHasil;
  let dasar = laba;
  if (aturan.tutupRugiDulu) {
    const before = netByAccount(data, { to: dayBefore(from) });
    const saldoLaba = -(sumPrefix(before, '3.3.') + sumPrefix(before, '3.2.')) - (sumPrefix(before, '4.') + sumPrefix(before, '5.') + sumPrefix(before, '6.') + sumPrefix(before, '7.'));
    if (saldoLaba < 0) dasar = laba + saldoLaba;
  }
  if (dasar < 0) dasar = 0;
  const pos = aturan.pos.map((p) => ({ nama: p.nama, tujuan: p.tujuan, persen: p.persen, jumlah: Math.round((dasar * p.persen) / 100) }));
  return { laba, dasar, pos };
}

function barisBagiHasil(aturan: AturanADART, hasil: HasilBagi): JournalLine[] {
  const lines: JournalLine[] = [];
  aturan.pos.forEach((p, i) => {
    const v = hasil.pos[i].jumlah;
    if (!v) return;
    if (p.tujuan === 'desa') lines.push({ akun: ACC.BH_DESA, unitId: PUSAT, debit: v, kredit: 0 }, { akun: ACC.UTANG_BH_DESA, unitId: PUSAT, debit: 0, kredit: v });
    else if (p.tujuan === 'masyarakat') lines.push({ akun: ACC.BH_MASY, unitId: PUSAT, debit: v, kredit: 0 }, { akun: ACC.UTANG_BH_MASY, unitId: PUSAT, debit: 0, kredit: v });
    else if ((p.tujuan === 'dicadangkan' || p.tujuan === 'lain') && p.akun)
      lines.push({ akun: ACC.LABA_TIDAK_DICADANGKAN, unitId: PUSAT, debit: v, kredit: 0 }, { akun: p.akun, unitId: PUSAT, debit: 0, kredit: v });
  });
  return lines;
}

/** Periode pembagian yang berakhir di bulan ini sesuai frekuensi, atau null. */
function periodeBagi(bulan: string, frek: AturanADART['frekuensi'], mulai: ISODate): { from: ISODate; to: ISODate } | null {
  const m = Number(bulan.slice(5, 7));
  const y = bulan.slice(0, 4);
  let from: string | null = null;
  if (frek === 'bulanan') from = `${bulan}-01`;
  if (frek === 'semester' && (m === 6 || m === 12)) from = `${y}-${m === 6 ? '01' : '07'}-01`;
  if (frek === 'tahunan' && m === 12) from = `${y}-01-01`;
  if (!from) return null;
  return { from: from < mulai ? mulai : from, to: endOfMonth(bulan) };
}

export interface HasilTutup {
  dibuat: Transaksi[];
  bagiHasil?: HasilBagi;
}

/**
 * Tutup bulan: membuat jurnal penyesuaian otomatis (penyusutan, HPP dari stok opname,
 * penyisihan piutang, bagi hasil sesuai AD/ART), lalu mengunci periode.
 */
export function tutupBulan(data: AppData, bulan: string): HasilTutup {
  const kurang = opnameBelumDiisi(data, bulan);
  if (kurang.length) throw new Error(kurang.map((k) => k.pesan).join('; '));
  const eom = endOfMonth(bulan);
  hapusOtomatis(data, `auto:${bulan}:`);
  const dibuat: Transaksi[] = [];

  // 1. Penyusutan aset tetap
  const susut = jurnalSusut(data, bulan);
  if (susut.length) {
    const tx = txManual(data, 'penyesuaian', eom, `Penyusutan aset tetap bulan ${bulan}`, addRK(data, susut), `auto:${bulan}:susut`);
    data.transaksi.push(tx);
    dibuat.push(tx);
  }

  // 2. HPP dari stok opname
  for (const so of data.stokOpname.filter((s) => s.tanggal === eom)) {
    const net = netByAccount(data, { to: eom, scope: so.unitId });
    const buku = net.get(so.akun) ?? 0;
    const selisih = buku - so.nilai;
    if (!selisih) continue;
    const hpp = HPP_UNTUK[so.akun];
    const lines: JournalLine[] =
      selisih > 0
        ? [{ akun: hpp, unitId: so.unitId, debit: selisih, kredit: 0 }, { akun: so.akun, unitId: so.unitId, debit: 0, kredit: selisih }]
        : [{ akun: so.akun, unitId: so.unitId, debit: -selisih, kredit: 0 }, { akun: hpp, unitId: so.unitId, debit: 0, kredit: -selisih }];
    const tx = txManual(data, 'penyesuaian', eom, `Harga pokok penjualan dari stok opname ${bulan}`, lines, `auto:${bulan}:hpp:${so.unitId}:${so.akun}`);
    data.transaksi.push(tx);
    dibuat.push(tx);
  }

  // 3. Penyisihan piutang tak tertagih
  const butuh = penyisihanDibutuhkan(data, eom);
  const unitIds = new Set([...butuh.keys(), ...data.unit.map((u) => u.id)]);
  const lp: JournalLine[] = [];
  for (const unitId of unitIds) {
    const net = netByAccount(data, { to: eom, scope: unitId });
    const ada = -(net.get(ACC.PENYISIHAN_PIUTANG) ?? 0);
    const delta = (butuh.get(unitId) ?? 0) - ada;
    if (!delta) continue;
    if (delta > 0) lp.push({ akun: ACC.BEBAN_PENYISIHAN, unitId, debit: delta, kredit: 0 }, { akun: ACC.PENYISIHAN_PIUTANG, unitId, debit: 0, kredit: delta });
    else lp.push({ akun: ACC.PENYISIHAN_PIUTANG, unitId, debit: -delta, kredit: 0 }, { akun: ACC.BEBAN_PENYISIHAN, unitId, debit: 0, kredit: -delta });
  }
  if (lp.length) {
    const tx = txManual(data, 'penyesuaian', eom, `Penyesuaian penyisihan piutang tak tertagih ${bulan}`, lp, `auto:${bulan}:piutang`);
    data.transaksi.push(tx);
    dibuat.push(tx);
  }

  // 4. Bagi hasil sesuai AD/ART
  let bagiHasil: HasilBagi | undefined;
  const aturan = aturanBerlaku(data, eom);
  if (aturan) {
    const per = periodeBagi(bulan, aturan.frekuensi, data.mulaiPembukuan);
    if (per) {
      bagiHasil = hitungBagiHasil(data, per.from, per.to, aturan);
      const lines = barisBagiHasil(aturan, bagiHasil);
      if (lines.length) {
        const tx = txManual(data, 'bagi_hasil', eom, `Pembagian hasil usaha ${per.from} s.d. ${per.to} (AD/ART ${aturan.nomorDokumen || ''})`.trim(), lines, `auto:${bulan}:bagihasil`);
        data.transaksi.push(tx);
        dibuat.push(tx);
      }
    }
  }

  if (!data.bulanDitutup.includes(bulan)) data.bulanDitutup.push(bulan);
  data.bulanDitutup.sort();
  if (!data.terkunciSampai || data.terkunciSampai < eom) data.terkunciSampai = eom;
  repostAll(data);
  return { dibuat, bagiHasil };
}

/** Membuka kunci mulai bulan tertentu: menghapus jurnal otomatis bulan itu dan sesudahnya. */
export function bukaBulan(data: AppData, bulan: string) {
  data.transaksi = data.transaksi.filter((t) => {
    if (!t.sumber?.startsWith('auto:')) return true;
    const b = t.sumber.split(':')[1];
    return b < bulan;
  });
  data.bulanDitutup = data.bulanDitutup.filter((b) => b < bulan);
  const tahun = Number(bulan.slice(0, 4));
  data.tahunDitutup = data.tahunDitutup.filter((y) => y < tahun);
  const prev = addMonths(bulan, -1);
  data.terkunciSampai = data.bulanDitutup.includes(prev) ? endOfMonth(prev) : undefined;
  repostAll(data);
}

/** Bulan-bulan yang belum ditutup dari awal pembukuan sampai akhir tahun. */
export function bulanBelumDitutup(data: AppData, tahun: number): string[] {
  const out: string[] = [];
  let m = ym(data.mulaiPembukuan);
  const akhir = `${tahun}-12`;
  while (m <= akhir) {
    if (!data.bulanDitutup.includes(m)) out.push(m);
    m = addMonths(m, 1);
  }
  return out;
}

/** Tutup buku tahunan: jurnal penutup (pendapatan & beban → Ikhtisar L/R → Saldo Laba). */
export function tutupBuku(data: AppData, tahun: number): Transaksi {
  const belum = bulanBelumDitutup(data, tahun);
  if (belum.length) throw new Error('Tutup bulan dulu: ' + belum.join(', '));
  const akhir = `${tahun}-12-31`;
  hapusOtomatis(data, `auto:${tahun}-12:penutup`);
  const lines: JournalLine[] = [];
  const unitIds = [PUSAT, ...data.unit.filter((u) => u.id !== PUSAT).map((u) => u.id)];
  for (const unitId of unitIds) {
    const net = netByAccount(data, { to: akhir, scope: unitId });
    let ikhtisar = 0;
    for (const [akun, v] of net) {
      if (!v || !isIncomeStatement(akun)) continue;
      lines.push(v > 0 ? { akun, unitId, debit: 0, kredit: v } : { akun, unitId, debit: -v, kredit: 0 });
      ikhtisar += v; // debit bersih dipindah ke ikhtisar
    }
    // drawing bagi hasil (3.2) ditutup ke saldo laba
    let bh = 0;
    for (const [akun, v] of net) {
      if (!v || !akun.startsWith('3.2.')) continue;
      lines.push(v > 0 ? { akun, unitId, debit: 0, kredit: v } : { akun, unitId, debit: -v, kredit: 0 });
      bh += v;
    }
    if (ikhtisar) {
      lines.push(ikhtisar > 0 ? { akun: ACC.IKHTISAR, unitId, debit: ikhtisar, kredit: 0 } : { akun: ACC.IKHTISAR, unitId, debit: 0, kredit: -ikhtisar });
      lines.push(ikhtisar > 0 ? { akun: ACC.IKHTISAR, unitId, debit: 0, kredit: ikhtisar } : { akun: ACC.IKHTISAR, unitId, debit: -ikhtisar, kredit: 0 });
      lines.push(ikhtisar > 0 ? { akun: ACC.LABA_TIDAK_DICADANGKAN, unitId, debit: ikhtisar, kredit: 0 } : { akun: ACC.LABA_TIDAK_DICADANGKAN, unitId, debit: 0, kredit: -ikhtisar });
    }
    if (bh) lines.push(bh > 0 ? { akun: ACC.LABA_TIDAK_DICADANGKAN, unitId, debit: bh, kredit: 0 } : { akun: ACC.LABA_TIDAK_DICADANGKAN, unitId, debit: 0, kredit: -bh });
  }
  const tx = txManual(data, 'penutup', akhir, `Jurnal penutup tahun buku ${tahun}`, lines, `auto:${tahun}-12:penutup`);
  data.transaksi.push(tx);
  if (!data.tahunDitutup.includes(tahun)) data.tahunDitutup.push(tahun);
  data.terkunciSampai = akhir;
  repostAll(data);
  return tx;
}

/** true bila tanggal berada di periode terkunci. */
export const terkunci = (data: AppData, tanggal: ISODate) => !!data.terkunciSampai && tanggal <= data.terkunciSampai;
