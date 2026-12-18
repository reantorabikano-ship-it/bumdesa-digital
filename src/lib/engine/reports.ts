import { ACC, isKas, isRK, level, parentOf, type Account } from './coa';
import { accountIndex, allAccounts, cmpCode, headerPrefix, iterLines, netByAccount, sumPrefix, type Scope } from './ledger';
import type { AppData, ISODate, Transaksi } from './types';
import { dayBefore } from './util';

export interface Row {
  label: string;
  nilai?: number;
  banding?: number;
  /** 0 = judul golongan, 1 = bidang, 2 = kelompok, 3 = rincian */
  indent: number;
  bold?: boolean;
  total?: boolean;
  kode?: string;
}

export interface Period {
  from: ISODate;
  to: ISODate;
  scope: Scope;
}

const NON_OPERASIONAL: Transaksi['jenis'][] = ['penutup'];

/* ------------------------------------------------------------------ */
/* Laba Rugi — format Bab VI.A                                         */
/* ------------------------------------------------------------------ */

export interface LabaRugi {
  rows: Row[];
  pendapatan: number;
  hpp: number;
  labaKotor: number;
  beban: number;
  labaOperasi: number;
  lainLain: number;
  labaSebelumBagiHasil: number;
  bagiHasilDesa: number;
  bagiHasilMasyarakat: number;
  labaBersih: number;
}

function groupRows(accs: Account[], net: Map<string, number>, bidang: string, sign: 1 | -1, ringkas: boolean): { rows: Row[]; total: number } {
  const rows: Row[] = [];
  let total = 0;
  const kelompok = accs.filter((a) => a.header && level(a.code) === 3 && parentOf(a.code) === bidang);
  for (const k of kelompok) {
    const v = sign * sumPrefix(net, headerPrefix(k.code));
    total += v;
    if (ringkas && !v) continue;
    rows.push({ label: k.name, nilai: v, indent: 2, kode: k.code });
  }
  return { rows, total };
}

export function labaRugi(data: AppData, p: Period, ringkas = true): LabaRugi {
  const accs = allAccounts(data);
  const net = netByAccount(data, { from: p.from, to: p.to, scope: p.scope, excludeJenis: NON_OPERASIONAL });
  const rows: Row[] = [];
  const sec = (judul: string) => rows.push({ label: judul, indent: 0, bold: true });

  // Pendapatan usaha
  sec('PENDAPATAN USAHA');
  let pendapatan = 0;
  for (const [bidang, nama] of [['4.1.00.00', 'Pendapatan Jasa'], ['4.2.00.00', 'Pendapatan Penjualan Barang Dagangan'], ['4.3.00.00', 'Pendapatan Penjualan Barang Jadi']] as const) {
    const g = groupRows(accs, net, bidang, -1, ringkas);
    pendapatan += g.total;
    if (ringkas && !g.total) continue;
    rows.push({ label: nama, indent: 1, bold: true });
    rows.push(...g.rows);
    rows.push({ label: 'Total ' + nama, nilai: g.total, indent: 1, total: true });
  }
  rows.push({ label: 'Total Pendapatan', nilai: pendapatan, indent: 0, total: true, bold: true });

  sec('HARGA POKOK PENJUALAN');
  let hpp = 0;
  for (const [bidang, nama] of [['5.1.00.00', 'Harga Pokok Penjualan Barang Dagangan'], ['5.2.00.00', 'Harga Pokok Penjualan Barang Jadi'], ['5.3.00.00', 'Harga Pokok Produksi']] as const) {
    const v = sumPrefix(net, headerPrefix(bidang));
    hpp += v;
    if (ringkas && !v) continue;
    rows.push({ label: nama, nilai: v, indent: 1 });
  }
  rows.push({ label: 'Total Harga Pokok Penjualan', nilai: hpp, indent: 0, total: true, bold: true });
  const labaKotor = pendapatan - hpp;
  rows.push({ label: 'LABA (RUGI) KOTOR', nilai: labaKotor, indent: 0, total: true, bold: true });

  sec('BEBAN-BEBAN USAHA');
  let beban = 0;
  for (const [bidang, nama] of [['6.1.00.00', 'Beban Administrasi dan Umum'], ['6.2.00.00', 'Beban Operasional'], ['6.3.00.00', 'Beban Pemasaran']] as const) {
    const g = groupRows(accs, net, bidang, 1, ringkas);
    beban += g.total;
    if (ringkas && !g.total) continue;
    rows.push({ label: nama, indent: 1, bold: true });
    rows.push(...g.rows);
    rows.push({ label: 'Total ' + nama, nilai: g.total, indent: 1, total: true });
  }
  rows.push({ label: 'Total Beban-Beban', nilai: beban, indent: 0, total: true, bold: true });
  const labaOperasi = labaKotor - beban;
  rows.push({ label: 'LABA (RUGI) OPERASI', nilai: labaOperasi, indent: 0, total: true, bold: true });

  sec('PENDAPATAN DAN BEBAN LAIN-LAIN');
  const pl = groupRows(accs, net, '7.1.00.00', -1, ringkas);
  rows.push({ label: 'Pendapatan Lain-lain', indent: 1, bold: true }, ...pl.rows, { label: 'Total Pendapatan Lain-lain', nilai: pl.total, indent: 1, total: true });
  const bl = groupRows(accs, net, '7.2.00.00', 1, ringkas);
  rows.push({ label: 'Beban Lain-lain', indent: 1, bold: true }, ...bl.rows, { label: 'Total Beban Lain-lain', nilai: bl.total, indent: 1, total: true });
  const pajak = sumPrefix(net, '7.3.');
  rows.push({ label: 'Beban Pajak', nilai: pajak, indent: 1 });
  const lainLain = pl.total - bl.total - pajak;
  rows.push({ label: 'Total Pendapatan dan Beban Lain-lain', nilai: lainLain, indent: 0, total: true, bold: true });

  const labaSebelumBagiHasil = labaOperasi + lainLain;
  rows.push({ label: 'LABA (RUGI) SEBELUM BAGI HASIL', nilai: labaSebelumBagiHasil, indent: 0, total: true, bold: true });
  const bagiHasilDesa = sumPrefix(net, '3.2.01.');
  const bagiHasilMasyarakat = sumPrefix(net, '3.2.02.');
  rows.push({ label: 'BAGI HASIL PENYERTAAN MODAL DESA', nilai: bagiHasilDesa, indent: 0 });
  rows.push({ label: 'BAGI HASIL PENYERTAAN MODAL MASYARAKAT', nilai: bagiHasilMasyarakat, indent: 0 });
  const labaBersih = labaSebelumBagiHasil - bagiHasilDesa - bagiHasilMasyarakat;
  rows.push({ label: 'LABA (RUGI) BERSIH SETELAH BAGI HASIL KE PEMILIK', nilai: labaBersih, indent: 0, total: true, bold: true });

  return { rows, pendapatan, hpp, labaKotor, beban, labaOperasi, lainLain, labaSebelumBagiHasil, bagiHasilDesa, bagiHasilMasyarakat, labaBersih };
}

/** Laba (rugi) yang belum ditutup ke saldo laba sampai tanggal tertentu (gol 4–7, dalam tanda ekuitas). */
function labaBelumDitutup(net: Map<string, number>): number {
  return -(sumPrefix(net, '4.') + sumPrefix(net, '5.') + sumPrefix(net, '6.') + sumPrefix(net, '7.'));
}

/* ------------------------------------------------------------------ */
/* Perubahan Ekuitas — format Bab VI.B                                 */
/* ------------------------------------------------------------------ */

export interface PerubahanEkuitas {
  rows: Row[];
  ekuitasAkhir: number;
}

export function perubahanEkuitas(data: AppData, p: Period): PerubahanEkuitas {
  const before = netByAccount(data, { to: dayBefore(p.from), scope: p.scope });
  const during = netByAccount(data, { from: p.from, to: p.to, scope: p.scope, excludeJenis: NON_OPERASIONAL });
  const end = netByAccount(data, { to: p.to, scope: p.scope });
  const lr = labaRugi(data, p);
  const E = (m: Map<string, number>, pre: string) => -sumPrefix(m, pre);

  const modalDesaAwal = E(before, '3.1.01.');
  const modalMasyAwal = E(before, '3.1.02.');
  const modalDesaTambah = E(during, '3.1.01.');
  const modalMasyTambah = E(during, '3.1.02.');
  const modalAkhir = modalDesaAwal + modalMasyAwal + modalDesaTambah + modalMasyTambah;

  // saldo laba awal: saldo laba + bagi hasil & laba yang belum ditutup sebelum periode
  const cadanganAwal = E(before, '3.3.') - E(before, '3.3.01.01');
  const tidakDicadangkanAwal = E(before, '3.3.01.01') + E(before, '3.2.') + labaBelumDitutup(before);
  const saldoLabaAkhir = tidakDicadangkanAwal + cadanganAwal + lr.labaSebelumBagiHasil - lr.bagiHasilDesa - lr.bagiHasilMasyarakat;
  const donasi = E(end, '3.4.');
  const rk = p.scope === 'gabungan' ? 0 : E(end, '3.8.');
  const ekuitasAkhir = modalAkhir + saldoLabaAkhir + donasi + rk;

  const rows: Row[] = [
    { label: 'PENYERTAAN MODAL', indent: 0, bold: true },
    { label: 'Penyertaan modal awal:', indent: 1 },
    { label: 'Penyertaan Modal Desa', nilai: modalDesaAwal, indent: 2 },
    { label: 'Penyertaan Modal Masyarakat', nilai: modalMasyAwal, indent: 2 },
    { label: 'Penambahan investasi periode berjalan:', indent: 1 },
    { label: 'Penyertaan Modal Desa', nilai: modalDesaTambah, indent: 2 },
    { label: 'Penyertaan Modal Masyarakat', nilai: modalMasyTambah, indent: 2 },
    { label: 'Penyertaan Modal Akhir', nilai: modalAkhir, indent: 1, total: true, bold: true },
    { label: 'SALDO LABA', indent: 0, bold: true },
    { label: 'Saldo laba awal:', indent: 1 },
    { label: 'Saldo Laba Tidak Dicadangkan', nilai: tidakDicadangkanAwal, indent: 2 },
    { label: 'Saldo Laba Dicadangkan', nilai: cadanganAwal, indent: 2 },
    { label: 'Laba (Rugi) periode berjalan', nilai: lr.labaSebelumBagiHasil, indent: 1 },
    { label: 'Bagi hasil penyertaan:', indent: 1 },
    { label: 'Bagi Hasil Penyertaan Modal Desa', nilai: lr.bagiHasilDesa, indent: 2 },
    { label: 'Bagi Hasil Penyertaan Modal Masyarakat', nilai: lr.bagiHasilMasyarakat, indent: 2 },
    { label: 'Saldo Laba Akhir', nilai: saldoLabaAkhir, indent: 1, total: true, bold: true },
    { label: 'MODAL DONASI/SUMBANGAN', indent: 0, bold: true },
    { label: 'Modal Donasi/Sumbangan', nilai: donasi, indent: 1 },
  ];
  if (p.scope !== 'gabungan') rows.push({ label: 'RK PUSAT', indent: 0, bold: true }, { label: 'Rekening Koran Kantor Pusat', nilai: rk, indent: 1 });
  rows.push({ label: 'EKUITAS AKHIR', nilai: ekuitasAkhir, indent: 0, total: true, bold: true });
  return { rows, ekuitasAkhir };
}

/* ------------------------------------------------------------------ */
/* Posisi Keuangan (Neraca) — format Bab VI.C/D/E                      */
/* ------------------------------------------------------------------ */

export interface Neraca {
  rows: Row[];
  totalAset: number;
  totalKewajiban: number;
  totalEkuitas: number;
  seimbang: boolean;
}

function neracaValues(data: AppData, to: ISODate, scope: Scope) {
  const accs = allAccounts(data);
  const net = netByAccount(data, { to, scope });
  const out = new Map<string, number>();
  for (const a of accs) {
    if (!a.header || level(a.code) !== 3) continue;
    const g = a.code[0];
    if (g !== '1' && g !== '2') continue;
    if (scope === 'gabungan' && isRK(a.code)) continue;
    const v = sumPrefix(net, headerPrefix(a.code));
    out.set(a.code, g === '1' ? v : -v);
  }
  return { accs, net, out };
}

export function neraca(data: AppData, to: ISODate, scope: Scope, banding?: ISODate): Neraca {
  const cur = neracaValues(data, to, scope);
  const cmp = banding ? neracaValues(data, banding, scope) : null;
  const eqCur = perubahanEkuitas(data, { from: data.mulaiPembukuan, to, scope }).ekuitasAkhir;
  const eqCmp = banding && banding >= dayBefore(data.mulaiPembukuan) ? perubahanEkuitas(data, { from: data.mulaiPembukuan, to: banding, scope }).ekuitasAkhir : undefined;

  const rows: Row[] = [];
  const bidangList = (g: '1' | '2') => cur.accs.filter((a) => a.header && level(a.code) === 2 && a.code.startsWith(g + '.'));
  const totals = { aset: 0, kewajiban: 0, asetB: 0, kewajibanB: 0 };

  for (const g of ['1', '2'] as const) {
    rows.push({ label: g === '1' ? 'ASET' : 'KEWAJIBAN', indent: 0, bold: true });
    for (const b of bidangList(g)) {
      const kel = cur.accs.filter((a) => a.header && level(a.code) === 3 && parentOf(a.code) === b.code && cur.out.has(a.code));
      let t = 0;
      let tb = 0;
      const sub: Row[] = [];
      for (const k of kel) {
        const v = cur.out.get(k.code) ?? 0;
        const vb = cmp?.out.get(k.code) ?? 0;
        t += v;
        tb += vb;
        if (!v && !vb) continue;
        sub.push({ label: k.name, nilai: v, banding: cmp ? vb : undefined, indent: 2, kode: k.code });
      }
      if (!sub.length) continue;
      rows.push({ label: b.name, indent: 1, bold: true }, ...sub, { label: 'Total ' + b.name, nilai: t, banding: cmp ? tb : undefined, indent: 1, total: true });
      if (g === '1') { totals.aset += t; totals.asetB += tb; } else { totals.kewajiban += t; totals.kewajibanB += tb; }
    }
    if (g === '1') rows.push({ label: 'TOTAL ASET', nilai: totals.aset, banding: cmp ? totals.asetB : undefined, indent: 0, total: true, bold: true });
    else rows.push({ label: 'TOTAL KEWAJIBAN', nilai: totals.kewajiban, banding: cmp ? totals.kewajibanB : undefined, indent: 0, total: true, bold: true });
  }
  rows.push({ label: 'EKUITAS', indent: 0, bold: true });
  rows.push({ label: 'Ekuitas Akhir', nilai: eqCur, banding: cmp ? eqCmp ?? 0 : undefined, indent: 1 });
  rows.push({ label: 'TOTAL EKUITAS', nilai: eqCur, banding: cmp ? eqCmp ?? 0 : undefined, indent: 0, total: true, bold: true });
  rows.push({ label: 'TOTAL KEWAJIBAN DAN EKUITAS', nilai: totals.kewajiban + eqCur, banding: cmp ? totals.kewajibanB + (eqCmp ?? 0) : undefined, indent: 0, total: true, bold: true });
  return { rows, totalAset: totals.aset, totalKewajiban: totals.kewajiban, totalEkuitas: eqCur, seimbang: Math.abs(totals.aset - totals.kewajiban - eqCur) < 1 };
}

/* ------------------------------------------------------------------ */
/* Arus Kas — metode langsung, format Bab VI.F                         */
/* ------------------------------------------------------------------ */

export type LakKey =
  | 'op_in_jual' | 'op_in_bunga' | 'op_in_lain'
  | 'op_out_pemasok' | 'op_out_gaji' | 'op_out_pajak' | 'op_out_bunga' | 'op_out_lain'
  | 'inv_in_aset' | 'inv_in_inv' | 'inv_out_aset' | 'inv_out_inv'
  | 'pd_in_modal_desa' | 'pd_in_modal_masy' | 'pd_in_donasi' | 'pd_in_utang' | 'pd_in_rk'
  | 'pd_out_bh_desa' | 'pd_out_bh_masy' | 'pd_out_utang' | 'pd_out_lain' | 'pd_out_rk';

export function lakKey(akun: string, masuk: boolean): LakKey {
  const s = (p: string) => akun.startsWith(p);
  if (s('1.1.99.') || s('3.8.')) return masuk ? 'pd_in_rk' : 'pd_out_rk';
  if (s('4.') || s('1.1.03.') || s('1.1.04.')) return masuk ? 'op_in_jual' : 'op_out_lain';
  if (s('7.1.01.') || s('7.1.02.')) return masuk ? 'op_in_bunga' : 'op_out_lain';
  if (s('7.1.05.') || s('7.2.04.')) return masuk ? 'inv_in_aset' : 'inv_out_aset';
  if (s('1.1.05.') || s('5.') || s('2.1.01.')) return masuk ? 'op_in_lain' : 'op_out_pemasok';
  if (s('6.1.01.') || s('6.2.01.') || s('6.3.01.') || s('2.1.03.')) return masuk ? 'op_in_lain' : 'op_out_gaji';
  if (s('2.1.02.') || s('7.3.') || s('1.1.07.03') || s('1.1.07.04')) return masuk ? 'op_in_lain' : 'op_out_pajak';
  if (s('7.2.02.')) return masuk ? 'op_in_lain' : 'op_out_bunga';
  if (s('1.3.') || s('1.4.') || s('1.9.')) return masuk ? 'inv_in_aset' : 'inv_out_aset';
  if (s('1.2.')) return masuk ? 'inv_in_inv' : 'inv_out_inv';
  if (s('3.1.01.')) return masuk ? 'pd_in_modal_desa' : 'pd_out_lain';
  if (s('3.1.02.')) return masuk ? 'pd_in_modal_masy' : 'pd_out_lain';
  if (s('3.4.')) return masuk ? 'pd_in_donasi' : 'pd_out_lain';
  if (s('2.2.')) return masuk ? 'pd_in_utang' : 'pd_out_utang';
  if (s('2.1.99.01') || s('3.2.01.')) return masuk ? 'pd_in_modal_desa' : 'pd_out_bh_desa';
  if (s('2.1.99.02') || s('3.2.02.')) return masuk ? 'pd_in_modal_masy' : 'pd_out_bh_masy';
  return masuk ? 'op_in_lain' : 'op_out_lain';
}

export const LAK_LABEL: Record<LakKey, string> = {
  op_in_jual: 'Penerimaan kas dari penjualan barang dan jasa',
  op_in_bunga: 'Penerimaan kas dari bunga dan dividen',
  op_in_lain: 'Penerimaan kas operasi lainnya',
  op_out_pemasok: 'Pengeluaran kas untuk pembayaran ke pemasok barang dan jasa',
  op_out_gaji: 'Pengeluaran kas untuk pembayaran gaji/upah pegawai/karyawan',
  op_out_pajak: 'Pengeluaran kas untuk pembayaran pajak',
  op_out_bunga: 'Pengeluaran kas untuk pembayaran bunga',
  op_out_lain: 'Pengeluaran kas untuk pembayaran beban-beban yang lain',
  inv_in_aset: 'Penerimaan kas dari penjualan aset tetap',
  inv_in_inv: 'Penerimaan kas dari penjualan investasi',
  inv_out_aset: 'Pengeluaran kas untuk pembelian aset tetap',
  inv_out_inv: 'Pengeluaran kas untuk pembelian investasi',
  pd_in_modal_desa: 'Penerimaan kas dari penyertaan modal desa',
  pd_in_modal_masy: 'Penerimaan kas dari penyertaan modal masyarakat',
  pd_in_donasi: 'Penerimaan kas dari modal donasi/sumbangan',
  pd_in_utang: 'Penerimaan kas dari utang jangka panjang',
  pd_in_rk: 'Penerimaan kas dari Kantor Pusat/unit lain',
  pd_out_bh_desa: 'Pembayaran bagi hasil penyertaan modal desa',
  pd_out_bh_masy: 'Pembayaran bagi hasil penyertaan modal masyarakat',
  pd_out_utang: 'Pembayaran pokok utang jangka panjang',
  pd_out_lain: 'Pengeluaran kas pendanaan lainnya',
  pd_out_rk: 'Penyerahan kas ke Kantor Pusat/unit lain',
};

export interface ArusKas {
  rows: Row[];
  bersih: { operasi: number; investasi: number; pendanaan: number };
  kasAwal: number;
  kasAkhir: number;
  cocok: boolean;
}

export function arusKas(data: AppData, p: Period): ArusKas {
  const amt = new Map<LakKey, number>();
  const add = (k: LakKey, v: number) => amt.set(k, (amt.get(k) ?? 0) + v);

  for (const tx of data.transaksi) {
    if (tx.batal || tx.tanggal < p.from || tx.tanggal > p.to) continue;
    if (tx.jenis === 'saldo_awal' || tx.jenis === 'penutup') continue;
    const inScope = (unitId: string, akun: string) => (p.scope === 'gabungan' ? !isRK(akun) : unitId === p.scope);
    const cash = tx.lines.filter((l) => isKas(l.akun) && inScope(l.unitId, l.akun));
    const c = cash.reduce((s, l) => s + l.debit - l.kredit, 0);
    if (!c) continue;
    const masuk = c > 0;
    // lawan: baris non-kas dari transaksi ini; untuk cakupan unit, perpindahan kas antar unit dianggap RK
    let counter = tx.lines.filter((l) => !isKas(l.akun) && !isRK(l.akun) && (masuk ? l.kredit : l.debit));
    if (p.scope !== 'gabungan') {
      const kasLain = tx.lines.some((l) => isKas(l.akun) && l.unitId !== p.scope);
      if (kasLain && !counter.length) {
        add(masuk ? 'pd_in_rk' : 'pd_out_rk', c);
        continue;
      }
    }
    if (!counter.length) continue; // pindah kas dalam cakupan yang sama
    const w = counter.reduce((s, l) => s + (masuk ? l.kredit : l.debit), 0);
    let sisa = c;
    counter.forEach((l, i) => {
      const part = i === counter.length - 1 ? sisa : Math.round((c * (masuk ? l.kredit : l.debit)) / w);
      sisa -= part;
      add(lakKey(l.akun, masuk), part);
    });
  }

  const sect = (judul: string, inKeys: LakKey[], outKeys: LakKey[], namaAkt: string) => {
    const rows: Row[] = [{ label: judul, indent: 0, bold: true }, { label: 'Arus kas masuk', indent: 1, bold: true }];
    let tin = 0;
    for (const k of inKeys) {
      const v = amt.get(k) ?? 0;
      tin += v;
      if (v || !k.endsWith('lain') && !k.endsWith('rk')) rows.push({ label: LAK_LABEL[k], nilai: v, indent: 2 });
    }
    rows.push({ label: 'Jumlah arus kas masuk dari aktivitas ' + namaAkt, nilai: tin, indent: 1, total: true });
    rows.push({ label: 'Arus kas keluar', indent: 1, bold: true });
    let tout = 0;
    for (const k of outKeys) {
      const v = -(amt.get(k) ?? 0);
      tout += v;
      if (v || !k.endsWith('lain') && !k.endsWith('rk')) rows.push({ label: LAK_LABEL[k], nilai: v, indent: 2 });
    }
    rows.push({ label: 'Jumlah arus kas keluar dari aktivitas ' + namaAkt, nilai: tout, indent: 1, total: true });
    rows.push({ label: 'Arus kas bersih dari aktivitas ' + namaAkt, nilai: tin - tout, indent: 0, total: true, bold: true });
    return { rows, net: tin - tout };
  };

  const op = sect('ARUS KAS DARI AKTIVITAS OPERASI', ['op_in_jual', 'op_in_bunga', 'op_in_lain'], ['op_out_pemasok', 'op_out_gaji', 'op_out_pajak', 'op_out_bunga', 'op_out_lain'], 'operasi');
  const inv = sect('ARUS KAS DARI AKTIVITAS INVESTASI', ['inv_in_aset', 'inv_in_inv'], ['inv_out_aset', 'inv_out_inv'], 'investasi');
  const pd = sect('ARUS KAS DARI AKTIVITAS PENDANAAN', ['pd_in_modal_desa', 'pd_in_modal_masy', 'pd_in_donasi', 'pd_in_utang', 'pd_in_rk'], ['pd_out_bh_desa', 'pd_out_bh_masy', 'pd_out_utang', 'pd_out_lain', 'pd_out_rk'], 'pendanaan');

  const kasNet = (to: ISODate) => {
    let s = 0;
    for (const l of iterLines(data, { to, scope: p.scope })) if (isKas(l.akun)) s += l.debit - l.kredit;
    return s;
  };
  const kasAwal = kasNet(dayBefore(p.from));
  const kasAkhirBuku = kasNet(p.to);
  const naik = op.net + inv.net + pd.net;
  const rows = [
    ...op.rows,
    ...inv.rows,
    ...pd.rows,
    { label: 'KENAIKAN (PENURUNAN) KAS', nilai: naik, indent: 0, total: true, bold: true },
    { label: 'SALDO KAS AWAL PERIODE', nilai: kasAwal, indent: 0 },
    { label: 'SALDO KAS AKHIR PERIODE', nilai: kasAwal + naik, indent: 0, total: true, bold: true },
  ];
  return { rows, bersih: { operasi: op.net, investasi: inv.net, pendanaan: pd.net }, kasAwal, kasAkhir: kasAwal + naik, cocok: Math.abs(kasAwal + naik - kasAkhirBuku) < 1 };
}

/* ------------------------------------------------------------------ */
/* Laporan pendukung                                                   */
/* ------------------------------------------------------------------ */

export interface NeracaSaldoRow {
  kode: string;
  nama: string;
  debit: number;
  kredit: number;
}

export function neracaSaldo(data: AppData, to: ISODate, scope: Scope, opts: { excludeJenis?: Transaksi['jenis'][] } = {}) {
  const idx = accountIndex(data);
  const net = netByAccount(data, { to, scope, excludeJenis: opts.excludeJenis });
  const rows: NeracaSaldoRow[] = [...net.entries()]
    .filter(([, v]) => Math.abs(v) >= 0.5)
    .sort(([a], [b]) => cmpCode(a, b))
    .map(([kode, v]) => ({ kode, nama: idx.get(kode)?.name ?? kode, debit: v > 0 ? v : 0, kredit: v < 0 ? -v : 0 }));
  const totalDebit = rows.reduce((s, r) => s + r.debit, 0);
  const totalKredit = rows.reduce((s, r) => s + r.kredit, 0);
  return { rows, totalDebit, totalKredit, seimbang: Math.abs(totalDebit - totalKredit) < 1 };
}

export function jurnalUmum(data: AppData, p: Period, jenis?: Transaksi['jenis'][]) {
  const idx = accountIndex(data);
  return data.transaksi
    .filter((t) => !t.batal && t.tanggal >= p.from && t.tanggal <= p.to && (!jenis || jenis.includes(t.jenis)))
    .sort((a, b) => (a.tanggal === b.tanggal ? a.nomor.localeCompare(b.nomor) : a.tanggal.localeCompare(b.tanggal)))
    .map((t) => ({
      tx: t,
      lines: t.lines
        .filter((l) => (p.scope === 'gabungan' ? !isRK(l.akun) : l.unitId === p.scope))
        .map((l) => ({ ...l, nama: idx.get(l.akun)?.name ?? l.akun })),
    }))
    .filter((j) => j.lines.length);
}

export function bukuBesar(data: AppData, akun: string, p: Period) {
  const awal = (() => {
    let s = 0;
    for (const l of iterLines(data, { to: dayBefore(p.from), scope: p.scope })) if (l.akun === akun) s += l.debit - l.kredit;
    return s;
  })();
  let saldo = awal;
  const rows = [...iterLines(data, { from: p.from, to: p.to, scope: p.scope })]
    .filter((l) => l.akun === akun)
    .sort((a, b) => (a.tx.tanggal === b.tx.tanggal ? a.tx.nomor.localeCompare(b.tx.nomor) : a.tx.tanggal.localeCompare(b.tx.tanggal)))
    .map((l) => {
      saldo += l.debit - l.kredit;
      return { tanggal: l.tx.tanggal, nomor: l.tx.nomor, keterangan: l.tx.keterangan, debit: l.debit, kredit: l.kredit, saldo };
    });
  return { awal, rows, akhir: saldo };
}

/** Saldo per tempat uang (kas & bank). */
export function saldoKas(data: AppData, to?: ISODate) {
  const net = netByAccount(data, { to, scope: 'gabungan' });
  return data.tempatUang.map((k) => ({ ...k, saldo: net.get(k.akun) ?? 0 }));
}

export { ACC };
