import { nextChildCode, type Account } from './coa';
import { AKUN_PENDAPATAN_DEFAULT, KATALOG_USAHA, kategoriBawaan } from './catalog';
import { allAccounts } from './ledger';
import type { AppData, AturanADART, PosPembagian, SifatUsaha, TempatUang, Unit } from './types';
import { PUSAT } from './types';
import { uid } from './util';

export const DATA_VERSION = 1;

export function dataKosong(): AppData {
  const y = new Date().getFullYear();
  return {
    versi: DATA_VERSION,
    profil: { nama: '', alamat: '', desa: '', kecamatan: '', kabupaten: '', nomorPerdes: '', direktur: '', bendahara: '', pengawas: '' },
    mulaiPembukuan: `${y}-01-01`,
    siap: false,
    akunKustom: [],
    unit: [{ id: PUSAT, nama: 'Kantor Pusat', sifat: 'pusat', katalog: 'pusat', akunPendapatan: '4.1.05.99', modeStok: 'opname', aktif: true }],
    tempatUang: [{ id: 'kas-tunai', nama: 'Kas Tunai', jenis: 'tunai', akun: '1.1.01.01', unitId: PUSAT, aktif: true }],
    kategori: kategoriBawaan(),
    transaksi: [],
    aset: [],
    barang: [],
    stokOpname: [],
    aturan: [],
    tarifPiutang: { lancarHari: 30, kurangLancarHari: 90, diragukanHari: 180, persen: [0.5, 10, 50, 100] },
    tahunDitutup: [],
    bulanDitutup: [],
    riwayat: [],
  };
}

function addAccount(data: AppData, parent: string, name: string, normal: Account['normal'], from = 1): string {
  const used = allAccounts(data).map((a) => a.code);
  const code = nextChildCode(parent, used, from);
  data.akunKustom.push({ code, name, normal, custom: true });
  return code;
}

/** Menambah unit usaha dari katalog atau buatan sendiri, lengkap dengan akun RK & sub-akun pendapatan. */
export function tambahUnit(data: AppData, opts: { nama: string; katalog?: string; sifat?: Exclude<SifatUsaha, 'pusat'> }): Unit {
  const kat = KATALOG_USAHA.find((k) => k.key === opts.katalog);
  const sifat = kat?.sifat ?? opts.sifat ?? 'jasa';
  const akunRK = addAccount(data, '1.1.99.00', 'RK Unit ' + opts.nama, 'D');
  let akunPendapatan = kat?.akunPendapatan ?? AKUN_PENDAPATAN_DEFAULT[sifat];
  if (!kat) {
    const parent = sifat === 'dagang' ? '4.2.01.00' : sifat === 'produksi' ? '4.3.01.00' : '4.1.05.00';
    akunPendapatan = addAccount(data, parent, 'Pendapatan ' + opts.nama, 'K', 10);
  }
  const unit: Unit = { id: uid(), nama: opts.nama, sifat, katalog: kat?.key ?? 'custom', akunPendapatan, akunRK, modeStok: 'opname', aktif: true };
  data.unit.push(unit);
  return unit;
}

export function tambahRekening(data: AppData, opts: { nama: string; noRekening?: string; unitId?: string; jenis?: TempatUang['jenis'] }): TempatUang {
  const jenis = opts.jenis ?? 'bank';
  const akun = jenis === 'kecil' && !data.tempatUang.some((k) => k.akun === '1.1.01.98') ? '1.1.01.98' : addAccount(data, '1.1.01.00', jenis === 'bank' ? 'Kas di Bank ' + opts.nama : opts.nama, 'D', 2);
  const k: TempatUang = { id: uid(), nama: opts.nama, jenis, akun, unitId: opts.unitId ?? PUSAT, noRekening: opts.noRekening, aktif: true };
  data.tempatUang.push(k);
  return k;
}

/** Simpan aturan AD/ART; pos dicadangkan/lain otomatis mendapat sub-akun saldo laba. */
export function simpanAturan(data: AppData, aturan: AturanADART): AturanADART {
  const total = aturan.pos.reduce((s, p) => s + Number(p.persen || 0), 0);
  if (Math.abs(total - 100) > 0.001) throw new Error(`Total persentase harus 100% (sekarang ${total}%)`);
  for (const p of aturan.pos as PosPembagian[]) {
    if ((p.tujuan === 'dicadangkan' || p.tujuan === 'lain') && !p.akun) p.akun = addAccount(data, '3.3.01.00', 'Saldo Laba Dicadangkan — ' + p.nama, 'K', 4);
  }
  const i = data.aturan.findIndex((a) => a.id === aturan.id);
  if (i >= 0) data.aturan[i] = aturan;
  else data.aturan.push(aturan);
  return aturan;
}
