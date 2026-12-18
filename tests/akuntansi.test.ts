import { describe, expect, it } from 'vitest';
import { dataKosong, simpanAturan, tambahRekening, tambahUnit } from '../src/lib/engine/setup';
import { simpanSaldoAwal, inputKosong } from '../src/lib/engine/saldoAwal';
import { buatTx } from '../src/lib/engine/transaksi';
import { repostAll, stokBarang } from '../src/lib/engine/posting';
import { arusKas, labaRugi, neraca, neracaSaldo, perubahanEkuitas } from '../src/lib/engine/reports';
import { tutupBulan, tutupBuku, bukaBulan } from '../src/lib/engine/closing';
import { susutBulan, akumulasiSampai } from '../src/lib/engine/aset';
import { tagihanTerbuka, penyisihanDibutuhkan } from '../src/lib/engine/piutang';
import { BASE_ACCOUNTS } from '../src/lib/engine/coa';
import type { AppData, Transaksi } from '../src/lib/engine/types';
import { PUSAT } from '../src/lib/engine/types';

function setup() {
  const d = dataKosong();
  d.mulaiPembukuan = '2026-01-01';
  const toko = tambahUnit(d, { nama: 'Toko Desa', katalog: 'toko' });
  const air = tambahUnit(d, { nama: 'Air Bersih', katalog: 'air' });
  const bri = tambahRekening(d, { nama: 'BRI' });
  const kasToko = tambahRekening(d, { nama: 'Kas Toko', unitId: toko.id, jenis: 'tunai' });
  return { d, toko, air, bri, kasToko };
}

function add(d: AppData, p: Partial<Transaksi> & Pick<Transaksi, 'jenis' | 'tanggal'>) {
  const t = buatTx(d, p);
  d.transaksi.push(t);
  repostAll(d);
  return t;
}

const balanced = (d: AppData) => d.transaksi.every((t) => Math.abs(t.lines.reduce((s, l) => s + l.debit - l.kredit, 0)) < 1);
const unitBalanced = (d: AppData) =>
  d.transaksi.every((t) => {
    const m = new Map<string, number>();
    for (const l of t.lines) m.set(l.unitId, (m.get(l.unitId) ?? 0) + l.debit - l.kredit);
    return [...m.values()].every((v) => Math.abs(v) < 1);
  });

describe('bagan akun', () => {
  it('kode unik dan berformat X.X.XX.XX', () => {
    const codes = BASE_ACCOUNTS.map((a) => a.code);
    expect(new Set(codes).size).toBe(codes.length);
    for (const c of codes) expect(c).toMatch(/^\d\.\d\.\d{2}\.\d{2}$/);
  });
});

describe('siklus akuntansi lengkap', () => {
  it('saldo awal → transaksi → tutup bulan → laporan seimbang', () => {
    const { d, toko, air, bri, kasToko } = setup();
    const inp = inputKosong();
    inp.kas = [{ tempatUangId: 'kas-tunai', saldo: 5_000_000 }, { tempatUangId: bri.id, saldo: 20_000_000 }];
    inp.persediaan = [{ unitId: toko.id, akun: '1.1.05.01', nilai: 3_000_000 }];
    inp.piutang = [{ pihak: 'Pak Budi', unitId: toko.id, jumlah: 1_000_000, jatuhTempo: '2025-12-20' }];
    inp.utang = [{ pihak: 'CV Sumber', unitId: toko.id, jumlah: 2_000_000, jatuhTempo: '2026-01-15' }];
    inp.aset = [{ nama: 'Motor roda tiga', jenis: 'kendaraan', unitId: toko.id, tanggalPerolehan: '2024-01-10', harga: 24_000_000, akumulasi: 4_000_000 }];
    inp.modalDesa = 40_000_000;
    inp.modalMasyarakat = 5_000_000;
    simpanSaldoAwal(d, inp);
    expect(balanced(d)).toBe(true);
    expect(unitBalanced(d)).toBe(true);

    // Neraca awal
    const n0 = neraca(d, '2025-12-31', 'gabungan');
    expect(n0.totalAset).toBe(5e6 + 20e6 + 3e6 + 1e6 + 20e6);
    expect(n0.seimbang).toBe(true);

    // Transaksi Januari
    add(d, { jenis: 'masuk', tanggal: '2026-01-05', unitId: toko.id, kasId: kasToko.id, kategoriId: 'm-pendapatan', akunLawan: toko.akunPendapatan, nominal: 4_500_000, keterangan: 'Penjualan sembako' });
    add(d, { jenis: 'keluar', tanggal: '2026-01-06', unitId: toko.id, kasId: 'kas-tunai', kategoriId: 'k-beli-dagang', akunLawan: '1.1.05.01', nominal: 2_000_000, keterangan: 'Kulakan beras' });
    add(d, { jenis: 'keluar', tanggal: '2026-01-10', unitId: air.id, kasId: bri.id, kategoriId: 'k-listrik', akunLawan: '6.1.04.01', nominal: 300_000, keterangan: 'Listrik pompa' });
    add(d, { jenis: 'masuk', tanggal: '2026-01-12', unitId: air.id, kasId: 'kas-tunai', kategoriId: 'm-pendapatan', akunLawan: air.akunPendapatan, nominal: 1_200_000, keterangan: 'Iuran air' });
    add(d, { jenis: 'masuk', tanggal: '2026-01-15', unitId: toko.id, kasId: kasToko.id, kategoriId: 'm-piutang', nominal: 600_000, pihak: 'Pak Budi', keterangan: 'Cicilan Pak Budi' });
    add(d, { jenis: 'keluar', tanggal: '2026-01-16', unitId: toko.id, kasId: 'kas-tunai', kategoriId: 'k-utang', nominal: 2_000_000, pihak: 'CV Sumber', keterangan: 'Lunas utang' });
    add(d, { jenis: 'pindah', tanggal: '2026-01-20', unitId: toko.id, kasId: kasToko.id, kasTujuanId: bri.id, nominal: 3_000_000, keterangan: 'Setor ke bank' });
    add(d, { jenis: 'jual_tempo', tanggal: '2026-01-25', unitId: toko.id, akunLawan: toko.akunPendapatan, nominal: 800_000, pihak: 'Bu Sri', jatuhTempo: '2026-02-25', keterangan: 'Jual tempo' });
    add(d, { jenis: 'masuk', tanggal: '2026-01-28', unitId: PUSAT, kasId: bri.id, kategoriId: 'm-modal-desa', akunLawan: '3.1.01.01', nominal: 10_000_000, keterangan: 'Penyertaan modal desa 2026' });
    expect(balanced(d)).toBe(true);
    expect(unitBalanced(d)).toBe(true);

    // Stok opname akhir Januari: 3.000.000 + 2.000.000 - 2.700.000 terjual
    d.stokOpname.push({ id: 'so1', unitId: toko.id, tanggal: '2026-01-31', nilai: 2_300_000, akun: '1.1.05.01' });
    const hasil = tutupBulan(d, '2026-01');
    expect(hasil.dibuat.some((t) => t.sumber?.includes('susut'))).toBe(true);
    expect(hasil.dibuat.some((t) => t.sumber?.includes('hpp'))).toBe(true);

    const p = { from: '2026-01-01', to: '2026-01-31', scope: 'gabungan' as const };
    const lr = labaRugi(d, p);
    expect(lr.pendapatan).toBe(4_500_000 + 1_200_000 + 800_000);
    expect(lr.hpp).toBe(2_700_000);
    // penyusutan kendaraan 24jt / 120 bulan = 200rb
    expect(lr.beban).toBeGreaterThanOrEqual(300_000 + 200_000);

    const nr = neraca(d, '2026-01-31', 'gabungan', '2025-12-31');
    expect(nr.seimbang).toBe(true);
    const ns = neracaSaldo(d, '2026-01-31', 'gabungan');
    expect(ns.seimbang).toBe(true);

    // Neraca per unit juga seimbang (berkat RK)
    for (const u of d.unit) expect(neraca(d, '2026-01-31', u.id).seimbang, u.nama).toBe(true);

    const ak = arusKas(d, p);
    expect(ak.cocok).toBe(true);
    expect(ak.kasAwal).toBe(25_000_000);
    expect(ak.bersih.pendanaan).toBe(10_000_000);

    const pe = perubahanEkuitas(d, p);
    expect(pe.ekuitasAkhir).toBe(nr.totalEkuitas);

    // tagihan terbuka & penyisihan
    const open = tagihanTerbuka(d, '1.1.03.01', '2026-01-31');
    expect(open.map((o) => [o.pihak, o.sisa])).toEqual([['Pak Budi', 400_000], ['Bu Sri', 800_000]]);
    expect(penyisihanDibutuhkan(d, '2026-01-31').get(toko.id)).toBe(Math.round(400_000 * 0.1 + 800_000 * 0.005));
  });

  it('bagi hasil AD/ART dan tutup buku tahunan', () => {
    const { d, toko } = setup();
    const inp = inputKosong();
    inp.kas = [{ tempatUangId: 'kas-tunai', saldo: 10_000_000 }];
    inp.modalDesa = 10_000_000;
    simpanSaldoAwal(d, inp);
    simpanAturan(d, {
      id: 'a1',
      berlakuMulai: '2026-01-01',
      nomorDokumen: 'AD/ART 01/2025',
      frekuensi: 'tahunan',
      tutupRugiDulu: true,
      pos: [
        { id: 'p1', nama: 'PADes', persen: 40, tujuan: 'desa' },
        { id: 'p2', nama: 'Masyarakat', persen: 10, tujuan: 'masyarakat' },
        { id: 'p3', nama: 'Cadangan', persen: 30, tujuan: 'dicadangkan' },
        { id: 'p4', nama: 'Dana sosial', persen: 5, tujuan: 'lain' },
        { id: 'p5', nama: 'Laba ditahan', persen: 15, tujuan: 'tidak_dicadangkan' },
      ],
    });
    expect(() => simpanAturan(d, { ...d.aturan[0], pos: [{ id: 'x', nama: 'x', persen: 50, tujuan: 'desa' }] })).toThrow();

    add(d, { jenis: 'masuk', tanggal: '2026-03-01', unitId: toko.id, kasId: 'kas-tunai', kategoriId: 'm-pendapatan', akunLawan: toko.akunPendapatan, nominal: 10_000_000, keterangan: 'Jual' });
    add(d, { jenis: 'keluar', tanggal: '2026-03-02', unitId: toko.id, kasId: 'kas-tunai', kategoriId: 'k-gaji-ops', akunLawan: '6.2.01.01', nominal: 2_000_000, keterangan: 'Upah' });
    for (let m = 1; m <= 12; m++) tutupBulan(d, `2026-${String(m).padStart(2, '0')}`);
    const lr = labaRugi(d, { from: '2026-01-01', to: '2026-12-31', scope: 'gabungan' });
    expect(lr.labaSebelumBagiHasil).toBe(8_000_000);
    expect(lr.bagiHasilDesa).toBe(3_200_000);
    expect(lr.bagiHasilMasyarakat).toBe(800_000);
    expect(lr.labaBersih).toBe(4_000_000);

    tutupBuku(d, 2026);
    expect(balanced(d)).toBe(true);
    const nr = neraca(d, '2026-12-31', 'gabungan');
    expect(nr.seimbang).toBe(true);
    // ekuitas = modal 10jt + saldo laba (8jt - 4jt bagi hasil)
    expect(nr.totalEkuitas).toBe(14_000_000);
    // utang bagi hasil tercatat
    expect(nr.totalKewajiban).toBe(4_000_000);
    // LR tahun yang sudah ditutup tetap sama
    expect(labaRugi(d, { from: '2026-01-01', to: '2026-12-31', scope: 'gabungan' }).labaSebelumBagiHasil).toBe(8_000_000);
    // tahun berikutnya: perubahan ekuitas mulai dari saldo laba yang sudah ditutup
    const pe = perubahanEkuitas(d, { from: '2027-01-01', to: '2027-01-31', scope: 'gabungan' });
    expect(pe.ekuitasAkhir).toBe(14_000_000);

    bukaBulan(d, '2026-12');
    expect(d.tahunDitutup).not.toContain(2026);
    expect(d.transaksi.some((t) => t.jenis === 'penutup')).toBe(false);
  });

  it('penyusutan garis lurus mulai bulan berikutnya, tanpa nilai residu', () => {
    const a = { id: 'x', nama: 'Laptop', jenis: 'komputer' as const, unitId: PUSAT, tanggalPerolehan: '2026-03-15', harga: 4_800_000, masaManfaatBulan: 48, akumulasiAwal: 0, dariSaldoAwal: false };
    expect(susutBulan(a, '2026-03', '2026-01-01')).toBe(0);
    expect(susutBulan(a, '2026-04', '2026-01-01')).toBe(100_000);
    expect(akumulasiSampai(a, '2030-12', '2026-01-01')).toBe(4_800_000);
    expect(susutBulan(a, '2030-04', '2026-01-01')).toBe(0);
    const tanah = { ...a, jenis: 'tanah' as const, masaManfaatBulan: 0 };
    expect(susutBulan(tanah, '2026-05', '2026-01-01')).toBe(0);
  });

  it('stok per barang menghitung HPP rata-rata', () => {
    const { d, toko } = setup();
    toko.modeStok = 'barang';
    d.barang.push({ id: 'b1', unitId: toko.id, nama: 'Beras 5kg', satuan: 'karung', hargaJual: 80_000, qtyAwal: 0, hargaPokokAwal: 0, aktif: true });
    const inp = inputKosong();
    inp.kas = [{ tempatUangId: 'kas-tunai', saldo: 5_000_000 }];
    inp.modalDesa = 5_000_000;
    simpanSaldoAwal(d, inp);
    add(d, { jenis: 'keluar', tanggal: '2026-01-02', unitId: toko.id, kasId: 'kas-tunai', kategoriId: 'k-beli-dagang', akunLawan: '1.1.05.01', nominal: 700_000, items: [{ barangId: 'b1', qty: 10, harga: 70_000 }], keterangan: 'Beli beras' });
    add(d, { jenis: 'keluar', tanggal: '2026-01-03', unitId: toko.id, kasId: 'kas-tunai', kategoriId: 'k-beli-dagang', akunLawan: '1.1.05.01', nominal: 750_000, items: [{ barangId: 'b1', qty: 10, harga: 75_000 }], keterangan: 'Beli beras' });
    add(d, { jenis: 'masuk', tanggal: '2026-01-04', unitId: toko.id, kasId: 'kas-tunai', kategoriId: 'm-jual-barang', akunLawan: toko.akunPendapatan, nominal: 400_000, items: [{ barangId: 'b1', qty: 5, harga: 80_000 }], keterangan: 'Jual beras' });
    const lr = labaRugi(d, { from: '2026-01-01', to: '2026-01-31', scope: toko.id });
    expect(lr.hpp).toBe(362_500);
    expect(stokBarang(d).get('b1')?.qty).toBe(15);
    expect(neraca(d, '2026-01-31', 'gabungan').seimbang).toBe(true);
  });
});
