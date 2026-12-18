import { describe, expect, test } from 'vitest';
import { dataKosong, tambahUnit, tambahRekening } from '../src/lib/engine/setup';
import { bacaTemplate, buatPenebak, terapkanTemplate, barisSaldoAwal } from '../src/lib/engine/imporTemplate';
import { repostAll } from '../src/lib/engine/posting';
import { neraca } from '../src/lib/engine/reports';

function siapkan() {
  const d = dataKosong();
  d.mulaiPembukuan = '2026-01-01';
  d.siap = true;
  tambahUnit(d, { nama: 'Pabrik Gula Aren', sifat: 'produksi' });
  tambahUnit(d, { nama: 'Toko Desa', katalog: 'toko' });
  tambahRekening(d, { nama: 'BRI' });
  return d;
}

describe('impor template', () => {
  test('buku kas ala buku lama: kolom alias, baris saldo dilewati, kategori ditebak', () => {
    const d = siapkan();
    const h = bacaTemplate(d, [
      { sheet: 'BUKU KAS', data: [
        ['Tgl', 'Uraian', 'Penerimaan (Rp)', 'Pengeluaran (Rp)', 'Saldo'],
        [null, 'Saldo awal bulan', null, null, 5000000],
        ['05/01/2026', 'Token listrik kantor', null, '200.000', null],
        ['2026-01-06', 'Penjualan gula aren 20 kg', 700000, null, null],
        ['7 Jan 2026', 'Honor direktur Januari', null, 1500000, null],
        ['8/1/2026', 'Bayar sesuatu', 10000, 20000, null],
        ['31/12/2025', 'Sebelum mulai', 1000, null, null],
        [null, 'Jumlah', 700000, 1700000, null],
      ] },
    ]);
    expect(h.transaksi.map((t) => t.tx.kategoriId)).toEqual(['k-listrik', 'm-pendapatan', 'k-gaji-adum']);
    expect(h.transaksi.every((t) => t.tebak)).toBe(true);
    expect(h.transaksi[0].tx.unitId).toBe('pusat');
    expect(h.masalah.map((m) => m.baris)).toEqual([6, 7]);
  });

  test('saldo awal, piutang, aset, barang tersimpan dan neraca seimbang', () => {
    const d = siapkan();
    const pos = barisSaldoAwal(d);
    const nilai: Record<string, number> = { 'Uang di Kas Tunai': 3_000_000, 'Uang di BRI': 10_000_000, 'Penyertaan modal desa (total s.d. tanggal mulai)': 20_000_000 };
    const h = bacaTemplate(d, [
      { sheet: 'SALDO AWAL', data: [['judul'], [], ['Pos', 'Nilai (Rp)'], ...pos.map((p) => [p.label, nilai[p.label] ?? null])] },
      { sheet: 'PIUTANG & UTANG', data: [['Jenis', 'Nama pihak', 'Unit', 'Jumlah (Rp)', 'Jatuh tempo', 'Jangka panjang'], ['Piutang', 'Pak Udin', 'Toko Desa', 500000, '2026-02-01', ''], ['Utang', 'CV Maju', '', 1_000_000, '', 'Tidak']] },
      { sheet: 'ASET TETAP', data: [['Nama aset', 'Jenis aset', 'Unit', 'Tanggal beli', 'Harga beli (Rp)', 'Akumulasi penyusutan', 'Masa manfaat (tahun)'], ['Motor roda tiga', 'Kendaraan', 'Pabrik Gula Aren', '2025-01-01', 24_000_000, '', '']] },
      { sheet: 'BARANG & STOK', data: [['Unit', 'Nama barang', 'Satuan', 'Harga jual', 'Stok awal', 'Harga beli per satuan'], ['Toko Desa', 'Beras 5 kg', 'karung', 75000, 10, 65000]] },
    ]);
    expect(h.masalah).toEqual([]);
    expect(h.saldoAwal!.aset[0].akumulasi).toBe(2_200_000); // 11 bulan × 200.000
    expect(h.barang).toHaveLength(1);
    terapkanTemplate(d, h);
    repostAll(d);
    const n = neraca(d, '2026-01-31', 'gabungan');
    expect(n.seimbang).toBe(true);
    // kas 13jt + piutang 0,5jt + motor 24jt - akumulasi (2,2jt + Jan 0,2jt bila sudah disusutkan) + stok 0,65jt
    expect(n.totalAset).toBeGreaterThan(35_000_000);
    expect(d.barang[0].qtyAwal).toBe(10);
  });

  test('penebak belajar dari transaksi yang sudah ada', () => {
    const d = siapkan();
    const h = bacaTemplate(d, [{ sheet: 'BUKU KAS', data: [['Tanggal', 'Uraian', 'Penerimaan', 'Pengeluaran', 'Kategori'], ['2026-01-02', 'Beli karung goni', null, 50000, 'Biaya operasional lainnya'], ['2026-01-03', 'Beli karung goni', null, 50000, 'Biaya operasional lainnya']] }]);
    terapkanTemplate(d, h);
    const t = buatPenebak(d);
    expect(t('karung goni lagi', 'keluar', d.kategori.filter((k) => k.arah === 'keluar'))?.id).toBe('k-ops-lain');
  });
});

describe('impor data dasar', () => {
  test('profil, unit, kas, aturan dari file dipakai sheet lain; impor ulang tidak menggandakan', () => {
    const d = siapkan();
    const sheets = [
      { sheet: 'PROFIL', data: [['Isian', 'Nilai'], ['Nama BUM Desa', 'BUM Desa Maju'], ['Desa', 'Wanio'], ['Direktur', ''], ['Mulai pembukuan di aplikasi', '01/01/2026']] },
      { sheet: 'UNIT USAHA', data: [['Nama unit', 'Jenis usaha', 'Cara catat stok'], ['Kantor Pusat', '(kantor pusat)', ''], ['Toko Desa', '', ''], ['Air Bersih', 'Jasa lainnya', ''], ['Produksi Sabun', 'Produksi lainnya', 'Stok opname']] },
      { sheet: 'KAS & REKENING', data: [['Nama', 'Jenis', 'No. rekening', 'Dipegang unit'], ['Kas Tunai', 'Kas tunai', '', 'Kantor Pusat'], ['BNI Sabun', 'Rekening bank', '123', 'Produksi Sabun'], ['2500000', 'Kas tunai', '', '']] },
      { sheet: 'ATURAN AD-ART', data: [['Nomor AD/ART', '01/2025'], ['Berlaku mulai', '01/01/2026'], ['Laba dibagi', 'Setiap tahun'], ['Tutup rugi tahun lalu dulu', 'Ya'], [], ['Nama pos', 'Tujuan', 'Persen (%)'], ['PADes', 'Bagi hasil Desa (PADes)', 40], ['Cadangan', 'Laba dicadangkan', 60]] },
      { sheet: 'BUKU KAS', data: [['Tanggal', 'Uraian', 'Penerimaan', 'Pengeluaran', 'Kategori', 'Unit', 'Kas'], ['05/01/2026', 'Setoran modal', 1_000_000, null, 'Penyertaan modal desa', '', 'BNI Sabun'], ['06/01/2026', 'Beli bahan sabun', null, 200_000, '', 'Produksi Sabun', 'BNI Sabun']] },
      { sheet: 'SALDO AWAL', data: [['judul'], [], ['Pos', 'Kas / Unit', 'Nilai (Rp)'], ['Uang di kas/rekening', 'BNI Sabun', 5_000_000], ['Persediaan bahan baku', 'Produksi Sabun', 300_000], ['Persediaan barang dagangan', 'Produksi Sabun', 1], ['Penyertaan modal desa', '', 5_000_000], ['Uang di Kas Tunai', null, 100_000]] },
    ];
    const h = bacaTemplate(d, sheets);
    expect(h.setup.profil).toEqual({ nama: 'BUM Desa Maju', desa: 'Wanio' });
    expect(h.setup.unitBaru.map((u) => u.nama)).toEqual(['Air Bersih', 'Produksi Sabun']);
    expect(h.setup.kasBaru.map((k) => k.nama)).toEqual(['BNI Sabun']);
    // kas angka saja ditolak; persediaan dagang di unit produksi ditolak
    expect(h.masalah.map((m) => m.sheet)).toEqual(['KAS & REKENING', 'SALDO AWAL']);
    expect(h.transaksi).toHaveLength(2);
    expect(h.saldoAwal!.kas.find((k) => k.saldo === 5_000_000)).toBeTruthy();
    expect(h.saldoAwal!.kas.reduce((s, k) => s + k.saldo, 0)).toBe(5_100_000); // label lama tetap dikenal
    // data asli belum berubah sebelum disimpan
    expect(d.unit.some((u) => u.nama === 'Produksi Sabun')).toBe(false);

    terapkanTemplate(d, h);
    repostAll(d);
    expect(d.profil.nama).toBe('BUM Desa Maju');
    const sabun = d.unit.find((u) => u.nama === 'Produksi Sabun')!;
    expect(sabun.sifat).toBe('produksi');
    const bni = d.tempatUang.find((k) => k.nama === 'BNI Sabun')!;
    expect(bni.unitId).toBe(sabun.id);
    expect(d.transaksi.some((t) => t.unitId === sabun.id && t.kasId === bni.id)).toBe(true);
    expect(d.aturan.at(-1)!.pos.map((p) => p.persen)).toEqual([40, 60]);
    expect(neraca(d, '2026-01-31', 'gabungan').seimbang).toBe(true);

    // impor ulang data dasar yang sama: tidak ada yang baru
    const h2 = bacaTemplate(d, sheets.slice(0, 4));
    expect(h2.setup.unitBaru).toEqual([]);
    expect(h2.setup.kasBaru).toEqual([]);
    expect(h2.setup.aturan).toBeUndefined();
    expect(h2.setup.profil).toEqual({});
  });

  test('aturan yang totalnya bukan 100% ditolak', () => {
    const d = siapkan();
    const h = bacaTemplate(d, [{ sheet: 'ATURAN AD-ART', data: [['Nama pos', 'Tujuan', 'Persen'], ['PADes', 'Bagi hasil Desa', 30], ['Cadangan', 'Laba dicadangkan', 30]] }]);
    expect(h.setup.aturan).toBeUndefined();
    expect(h.masalah[0].pesan).toMatch(/100%/);
  });
});
