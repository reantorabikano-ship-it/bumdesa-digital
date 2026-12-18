import { ACC, isKas } from './coa';
import { AKUN_ASET } from './aset';
import type { AppData, JournalLine, Transaksi, Unit } from './types';
import { PUSAT } from './types';

/** Jenis transaksi yang barisnya dimasukkan langsung (tidak dibentuk ulang dari formulir). */
export const MANUAL_JENIS: Transaksi['jenis'][] = ['saldo_awal', 'penyesuaian', 'bagi_hasil', 'penutup', 'jurnal_umum'];

export interface InvState {
  qty: number;
  nilai: number; // total nilai persediaan barang (rupiah)
}

export type Inventory = Map<string, InvState>;

export function initialInventory(data: AppData): Inventory {
  const inv: Inventory = new Map();
  for (const b of data.barang) inv.set(b.id, { qty: b.qtyAwal, nilai: Math.round(b.qtyAwal * b.hargaPokokAwal) });
  return inv;
}

export const avgCost = (s: InvState | undefined) => (s && s.qty > 0 ? s.nilai / s.qty : 0);

function unitOf(data: AppData, id: string): Unit | undefined {
  return data.unit.find((u) => u.id === id);
}

function persediaanAkun(unit: Unit | undefined) {
  return unit?.sifat === 'produksi'
    ? { persediaan: ACC.PERSEDIAAN_JADI, hpp: ACC.HPP_JADI }
    : { persediaan: ACC.PERSEDIAAN_DAGANG, hpp: ACC.HPP_DAGANG };
}

const D = (akun: string, unitId: string, v: number, extra: Partial<JournalLine> = {}): JournalLine => ({ akun, unitId, debit: Math.round(v), kredit: 0, ...extra });
const K = (akun: string, unitId: string, v: number, extra: Partial<JournalLine> = {}): JournalLine => ({ akun, unitId, debit: 0, kredit: Math.round(v), ...extra });

/** HPP & pengurangan stok untuk penjualan barang (mode stok per barang). */
function hppPenjualan(data: AppData, tx: Transaksi, inv: Inventory): JournalLine[] {
  if (!tx.items?.length) return [];
  const unit = unitOf(data, tx.unitId);
  const { persediaan, hpp } = persediaanAkun(unit);
  let total = 0;
  for (const it of tx.items) {
    const s = inv.get(it.barangId) ?? { qty: 0, nilai: 0 };
    const cost = Math.round(avgCost(s) * it.qty);
    s.qty -= it.qty;
    s.nilai -= cost;
    if (s.qty <= 0) s.nilai = s.qty === 0 ? 0 : s.nilai;
    inv.set(it.barangId, s);
    total += cost;
  }
  return total ? [D(hpp, tx.unitId, total), K(persediaan, tx.unitId, total)] : [];
}

function tambahStok(tx: Transaksi, inv: Inventory) {
  for (const it of tx.items ?? []) {
    const s = inv.get(it.barangId) ?? { qty: 0, nilai: 0 };
    s.qty += it.qty;
    s.nilai += Math.round(it.qty * it.harga);
    inv.set(it.barangId, s);
  }
}

/**
 * Menambahkan baris RK agar jurnal seimbang di setiap unit (Bab IV.B.3, Bab V).
 * Unit usaha memakai RK Pusat (3.8.01.01); Kantor Pusat memakai RK Unit (1.1.99.xx).
 * Di laporan gabungan kedua akun ini saling menghapus.
 */
export function addRK(data: AppData, lines: JournalLine[]): JournalLine[] {
  const imbalance = new Map<string, number>();
  for (const l of lines) imbalance.set(l.unitId, (imbalance.get(l.unitId) ?? 0) + l.debit - l.kredit);
  const out = lines.filter((l) => !(l.akun.startsWith('3.8.') || l.akun.startsWith('1.1.99.')));
  // hitung ulang tanpa baris RK lama
  imbalance.clear();
  for (const l of out) imbalance.set(l.unitId, (imbalance.get(l.unitId) ?? 0) + l.debit - l.kredit);
  for (const [unitId, d] of imbalance) {
    if (unitId === PUSAT || Math.abs(d) < 0.5) continue;
    const rkUnit = unitOf(data, unitId)?.akunRK;
    if (!rkUnit) throw new Error('Akun RK untuk unit belum dibuat: ' + unitId);
    // di unit: lawan dengan RK Pusat
    out.push(d > 0 ? K(ACC.RK_PUSAT, unitId, d) : D(ACC.RK_PUSAT, unitId, -d));
    // di pusat: RK Unit
    out.push(d > 0 ? D(rkUnit, PUSAT, d) : K(rkUnit, PUSAT, -d));
  }
  return out;
}

/** Membentuk baris jurnal dari transaksi formulir. `inv` diperbarui untuk mode stok per barang. */
export function postTx(data: AppData, tx: Transaksi, inv: Inventory): JournalLine[] {
  if (MANUAL_JENIS.includes(tx.jenis)) return addRK(data, tx.lines);

  const kas = data.tempatUang.find((k) => k.id === tx.kasId);
  const kat = data.kategori.find((k) => k.id === tx.kategoriId);
  const u = tx.unitId;
  const n = tx.nominal;
  const lawan = tx.akunLawan || kat?.akun || '';
  const pihak = tx.pihak?.trim() || undefined;
  const lines: JournalLine[] = [];

  switch (tx.jenis) {
    case 'masuk': {
      if (!kas) throw new Error('Tempat uang belum dipilih');
      lines.push(D(kas.akun, kas.unitId, n));
      if (kat?.khusus === 'pelunasan_piutang') lines.push(K(ACC.PIUTANG_USAHA, u, n, { pihak }));
      else lines.push(K(lawan, u, n, lawan.startsWith('2.') ? { pihak } : {}));
      if (kat?.khusus === 'jual_stok') lines.push(...hppPenjualan(data, tx, inv));
      break;
    }
    case 'keluar': {
      if (!kas) throw new Error('Tempat uang belum dipilih');
      switch (kat?.khusus) {
        case 'angsuran': {
          const bunga = Math.min(tx.bunga ?? 0, n);
          if (n - bunga) lines.push(D(lawan || '2.2.01.01', u, n - bunga, { pihak }));
          if (bunga) lines.push(D(ACC.BEBAN_BUNGA, u, bunga));
          break;
        }
        case 'bayar_utang':
          lines.push(D(ACC.UTANG_USAHA, u, n, { pihak }));
          break;
        case 'beli_aset': {
          const aset = data.aset.find((a) => a.id === tx.asetId);
          const akun = aset ? AKUN_ASET[aset.jenis].aset : lawan;
          lines.push(D(akun, aset?.unitId ?? u, n, { asetId: aset?.id }));
          break;
        }
        case 'beli_stok':
          lines.push(D(lawan, u, n));
          tambahStok(tx, inv);
          break;
        default:
          lines.push(D(lawan, u, n, lawan.startsWith('2.') ? { pihak } : {}));
      }
      lines.push(K(kas.akun, kas.unitId, n));
      break;
    }
    case 'pindah': {
      const tujuan = data.tempatUang.find((k) => k.id === tx.kasTujuanId);
      if (!kas || !tujuan) throw new Error('Tempat uang asal/tujuan belum dipilih');
      lines.push(D(tujuan.akun, tujuan.unitId, n), K(kas.akun, kas.unitId, n));
      break;
    }
    case 'jual_tempo': {
      lines.push(D(ACC.PIUTANG_USAHA, u, n, { pihak }), K(lawan, u, n));
      if (tx.items?.length) lines.push(...hppPenjualan(data, tx, inv));
      break;
    }
    case 'beli_tempo': {
      const aset = tx.asetId ? data.aset.find((a) => a.id === tx.asetId) : undefined;
      const akun = aset ? AKUN_ASET[aset.jenis].aset : lawan;
      lines.push(D(akun, aset?.unitId ?? u, n, aset ? { asetId: aset.id } : {}), K(ACC.UTANG_USAHA, u, n, { pihak }));
      if (tx.items?.length) tambahStok(tx, inv);
      break;
    }
    case 'jual_aset': {
      const aset = data.aset.find((a) => a.id === tx.asetId);
      if (!aset || !kas) throw new Error('Aset atau tempat uang belum dipilih');
      const m = AKUN_ASET[aset.jenis];
      // akumulasi yang sudah dibukukan untuk aset ini (saldo awal + penyusutan)
      let akum = 0;
      for (const t of data.transaksi) {
        if (t.batal || t.id === tx.id || t.tanggal > tx.tanggal) continue;
        for (const l of t.lines) if (l.asetId === aset.id && m.akumulasi && l.akun === m.akumulasi) akum += l.kredit - l.debit;
      }
      const buku = aset.harga - akum;
      if (n) lines.push(D(kas.akun, kas.unitId, n));
      if (akum) lines.push(D(m.akumulasi!, aset.unitId, akum, { asetId: aset.id }));
      lines.push(K(m.aset, aset.unitId, aset.harga, { asetId: aset.id }));
      const selisih = n - buku;
      if (selisih > 0) lines.push(K(ACC.UNTUNG_JUAL_ASET, aset.unitId, selisih));
      if (selisih < 0) lines.push(D(ACC.RUGI_JUAL_ASET, aset.unitId, -selisih));
      break;
    }
  }
  return addRK(data, lines.filter((l) => l.debit || l.kredit));
}

/** Membentuk ulang semua baris jurnal secara kronologis (dipanggil setiap ada perubahan). */
export function repostAll(data: AppData): void {
  const inv = initialInventory(data);
  const order = [...data.transaksi].sort((a, b) => (a.tanggal === b.tanggal ? a.dibuat.localeCompare(b.dibuat) : a.tanggal.localeCompare(b.tanggal)));
  for (const tx of order) {
    if (tx.batal) continue;
    tx.lines = postTx(data, tx, inv);
  }
}

/** Posisi stok per barang saat ini (mode stok per barang). */
export function stokBarang(data: AppData, sampai?: string): Inventory {
  const inv = initialInventory(data);
  const order = [...data.transaksi].filter((t) => !t.batal && (!sampai || t.tanggal <= sampai)).sort((a, b) => (a.tanggal === b.tanggal ? a.dibuat.localeCompare(b.dibuat) : a.tanggal.localeCompare(b.tanggal)));
  for (const tx of order) {
    if (!tx.items?.length) continue;
    const kat = data.kategori.find((k) => k.id === tx.kategoriId);
    if (tx.jenis === 'jual_tempo' || kat?.khusus === 'jual_stok') {
      for (const it of tx.items) {
        const s = inv.get(it.barangId) ?? { qty: 0, nilai: 0 };
        const cost = Math.round(avgCost(s) * it.qty);
        s.qty -= it.qty;
        s.nilai -= cost;
        inv.set(it.barangId, s);
      }
    } else if (tx.jenis === 'beli_tempo' || kat?.khusus === 'beli_stok') tambahStok(tx, inv);
  }
  return inv;
}

export const isCashLine = (akun: string) => isKas(akun);
