import { describe, expect, it } from 'vitest';
import {
  alasanTidakBisaHapusKas, alasanTidakBisaHapusUnit, dataKosong, hapusKas, hapusKategori, hapusUnit, tambahRekening, tambahUnit, ubahNamaUnit,
} from '../src/lib/engine/setup';
import { buatTx } from '../src/lib/engine/transaksi';
import { repostAll } from '../src/lib/engine/posting';
import { PUSAT } from '../src/lib/engine/types';

describe('hapus data master', () => {
  it('unit kosong bisa dihapus beserta akun buatannya; unit terpakai ditolak', () => {
    const d = dataKosong();
    const a = tambahUnit(d, { nama: 'Usaha Ikan', sifat: 'produksi' });
    const b = tambahUnit(d, { nama: 'Toko', katalog: 'toko' });
    const nAkun = d.akunKustom.length;
    hapusUnit(d, a.id);
    expect(d.unit.find((u) => u.id === a.id)).toBeUndefined();
    expect(d.akunKustom.length).toBe(nAkun - 2);
    d.mulaiPembukuan = '2026-01-01';
    d.transaksi.push(buatTx(d, { jenis: 'masuk', tanggal: '2026-01-02', unitId: b.id, kasId: 'kas-tunai', akunLawan: b.akunPendapatan, nominal: 1000 }));
    repostAll(d);
    expect(alasanTidakBisaHapusUnit(d, b.id)).toMatch(/1 transaksi/);
    expect(() => hapusUnit(d, b.id)).toThrow();
    expect(alasanTidakBisaHapusUnit(d, PUSAT)).toMatch(/Kantor Pusat/);
    ubahNamaUnit(d, b.id, 'Toko Sembako');
    expect(d.akunKustom.find((x) => x.code === b.akunRK)?.name).toBe('RK Unit Toko Sembako');
  });

  it('kas tanpa transaksi bisa dihapus, kas utama tidak', () => {
    const d = dataKosong();
    const k = tambahRekening(d, { nama: 'BRI' });
    expect(alasanTidakBisaHapusKas(d, 'kas-tunai')).not.toBe('');
    hapusKas(d, k.id);
    expect(d.tempatUang).toHaveLength(1);
    expect(d.akunKustom.some((a) => a.code === k.akun)).toBe(false);
  });

  it('kategori bawaan tidak bisa dihapus, kategori sendiri bisa', () => {
    const d = dataKosong();
    expect(() => hapusKategori(d, d.kategori[0].id)).toThrow(/bawaan/);
    d.kategori.push({ id: 'x', nama: 'Pakan', arah: 'keluar', akun: '6.1.99.99', ikon: '🏷️', aktif: true });
    hapusKategori(d, 'x');
    expect(d.kategori.some((k) => k.id === 'x')).toBe(false);
  });
});
