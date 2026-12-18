import { ACC } from './coa';
import { AKUN_ASET } from './aset';
import { addRK, repostAll } from './posting';
import { buatTx } from './transaksi';
import type { AppData, Aset, JenisAset, JournalLine, Transaksi } from './types';
import { PUSAT } from './types';
import { dayBefore, uid } from './util';

export interface InputSaldoAwal {
  kas: { tempatUangId: string; saldo: number }[];
  piutang: { pihak: string; unitId: string; jumlah: number; jatuhTempo: string }[];
  utang: { pihak: string; unitId: string; jumlah: number; jatuhTempo: string; jangkaPanjang?: boolean }[];
  persediaan: { unitId: string; akun: string; nilai: number }[];
  aset: { nama: string; jenis: JenisAset; unitId: string; tanggalPerolehan: string; harga: number; akumulasi: number; masaManfaatBulan?: number }[];
  modalDesa: number;
  modalMasyarakat: number;
  donasi: number;
  /** jika diisi, saldo laba dipakai apa adanya; jika tidak, dihitung sebagai penyeimbang */
  saldoLaba?: number;
}

export const inputKosong = (): InputSaldoAwal => ({ kas: [], piutang: [], utang: [], persediaan: [], aset: [], modalDesa: 0, modalMasyarakat: 0, donasi: 0 });

/** Ringkasan neraca awal & selisih penyeimbang. */
export function ringkasSaldoAwal(inp: InputSaldoAwal) {
  const aset =
    inp.kas.reduce((s, k) => s + k.saldo, 0) +
    inp.piutang.reduce((s, k) => s + k.jumlah, 0) +
    inp.persediaan.reduce((s, k) => s + k.nilai, 0) +
    inp.aset.reduce((s, k) => s + k.harga - k.akumulasi, 0);
  const kewajiban = inp.utang.reduce((s, k) => s + k.jumlah, 0);
  const modal = inp.modalDesa + inp.modalMasyarakat + inp.donasi;
  const saldoLabaPenyeimbang = aset - kewajiban - modal;
  return { aset, kewajiban, modal, saldoLabaPenyeimbang, selisih: inp.saldoLaba === undefined ? 0 : aset - kewajiban - modal - inp.saldoLaba };
}

/** Menyimpan saldo awal sebagai transaksi 'saldo_awal' bertanggal sehari sebelum mulai pembukuan. */
export function simpanSaldoAwal(data: AppData, inp: InputSaldoAwal): Transaksi[] {
  const r = ringkasSaldoAwal(inp);
  if (Math.abs(r.selisih) >= 1) throw new Error(`Saldo awal tidak seimbang. Selisih Rp${Math.round(r.selisih).toLocaleString('id-ID')}`);
  // hapus saldo awal lama
  const lamaAset = new Set(data.aset.filter((a) => a.dariSaldoAwal).map((a) => a.id));
  data.aset = data.aset.filter((a) => !lamaAset.has(a.id));
  data.transaksi = data.transaksi.filter((t) => t.jenis !== 'saldo_awal');

  const tgl = dayBefore(data.mulaiPembukuan);
  const utama: JournalLine[] = [];
  const D = (akun: string, unitId: string, v: number, x: Partial<JournalLine> = {}) => v && utama.push({ akun, unitId, debit: v, kredit: 0, ...x });
  const K = (akun: string, unitId: string, v: number, x: Partial<JournalLine> = {}) => v && utama.push({ akun, unitId, debit: 0, kredit: v, ...x });

  for (const k of inp.kas) {
    const t = data.tempatUang.find((x) => x.id === k.tempatUangId);
    if (t) D(t.akun, t.unitId, k.saldo);
  }
  for (const p of inp.persediaan) D(p.akun, p.unitId, p.nilai);
  for (const a of inp.aset) {
    const m = AKUN_ASET[a.jenis];
    const aset: Aset = {
      id: uid(),
      nama: a.nama,
      jenis: a.jenis,
      unitId: a.unitId,
      tanggalPerolehan: a.tanggalPerolehan,
      harga: a.harga,
      masaManfaatBulan: a.masaManfaatBulan ?? m.masaTahun * 12,
      akumulasiAwal: a.akumulasi,
      dariSaldoAwal: true,
    };
    data.aset.push(aset);
    D(m.aset, a.unitId, a.harga, { asetId: aset.id });
    if (m.akumulasi) K(m.akumulasi, a.unitId, a.akumulasi, { asetId: aset.id });
  }
  K(ACC.MODAL_DESA, PUSAT, inp.modalDesa);
  K(ACC.MODAL_MASY, PUSAT, inp.modalMasyarakat);
  K(ACC.DONASI, PUSAT, inp.donasi);
  for (const p of inp.piutang) D(ACC.PIUTANG_USAHA, p.unitId, p.jumlah, { pihak: p.pihak, jatuhTempo: p.jatuhTempo || tgl });
  for (const u of inp.utang) K(u.jangkaPanjang ? '2.2.02.01' : ACC.UTANG_USAHA, u.unitId, u.jumlah, { pihak: u.pihak, jatuhTempo: u.jatuhTempo || tgl });
  const saldoLaba = inp.saldoLaba ?? r.saldoLabaPenyeimbang;
  if (saldoLaba > 0) K(ACC.LABA_TIDAK_DICADANGKAN, PUSAT, saldoLaba);
  if (saldoLaba < 0) D(ACC.LABA_TIDAK_DICADANGKAN, PUSAT, -saldoLaba);

  const main = buatTx(data, { jenis: 'saldo_awal', tanggal: tgl, keterangan: 'Saldo awal neraca', nominal: 0 });
  main.lines = addRK(data, utama);
  main.nominal = main.lines.reduce((s, l) => s + l.debit, 0);
  data.transaksi.push(main);
  repostAll(data);
  return [main];
}
