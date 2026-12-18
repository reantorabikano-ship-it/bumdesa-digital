import type { Aset, AppData, JenisAset, JournalLine, Rupiah } from './types';
import { addMonths, monthsBetween, ym } from './util';

interface AkunAset {
  aset: string;
  akumulasi: string | null;
  beban: string | null;
  masaTahun: number;
  label: string;
}

/** Pemetaan jenis aset → akun & masa manfaat (Kepmendesa 136/2022 Bab II.F.3.g). */
export const AKUN_ASET: Record<JenisAset, AkunAset> = {
  tanah: { aset: '1.3.01.01', akumulasi: null, beban: null, masaTahun: 0, label: 'Tanah' },
  gedung: { aset: '1.3.05.01', akumulasi: '1.3.07.04', beban: '6.1.07.05', masaTahun: 20, label: 'Bangunan/Gedung dan Prasarana' },
  kendaraan: { aset: '1.3.02.01', akumulasi: '1.3.07.01', beban: '6.1.07.02', masaTahun: 10, label: 'Kendaraan' },
  alat_berat: { aset: '1.3.02.01', akumulasi: '1.3.07.01', beban: '6.1.07.02', masaTahun: 8, label: 'Truk, Alat Mekanik, dan Alat Berat' },
  mesin: { aset: '1.3.03.01', akumulasi: '1.3.07.02', beban: '6.1.07.03', masaTahun: 5, label: 'Mesin dan Instalasi' },
  komputer: { aset: '1.3.03.01', akumulasi: '1.3.07.02', beban: '6.1.07.03', masaTahun: 4, label: 'Komputer' },
  meubel: { aset: '1.3.04.01', akumulasi: '1.3.07.03', beban: '6.1.07.04', masaTahun: 5, label: 'Inventaris dan Peralatan / Meubelair' },
  lainnya: { aset: '1.3.99.99', akumulasi: '1.3.07.02', beban: '6.1.07.03', masaTahun: 5, label: 'Aset Tetap Lainnya' },
};

/** Bulan pertama penyusutan: bulan berikutnya setelah perolehan (aset baru) atau bulan mulai pembukuan (aset saldo awal). */
export function bulanMulaiSusut(a: Aset, mulaiPembukuan: string): string {
  return a.dariSaldoAwal ? ym(mulaiPembukuan) : addMonths(ym(a.tanggalPerolehan), 1);
}

export const susutPerBulan = (a: Aset): Rupiah =>
  a.masaManfaatBulan > 0 ? Math.round(a.harga / a.masaManfaatBulan) : 0;

/**
 * Penyusutan untuk satu bulan (garis lurus tanpa nilai residu).
 * Mengembalikan 0 bila belum mulai, sudah habis, atau sudah dilepas.
 */
export function susutBulan(a: Aset, bulan: string, mulaiPembukuan: string): Rupiah {
  if (!a.masaManfaatBulan || !AKUN_ASET[a.jenis].akumulasi) return 0;
  const start = bulanMulaiSusut(a, mulaiPembukuan);
  if (bulan < start) return 0;
  if (a.tanggalLepas && bulan > ym(a.tanggalLepas)) return 0;
  if (a.tanggalLepas && bulan === ym(a.tanggalLepas)) return 0;
  const per = susutPerBulan(a);
  const sudah = a.akumulasiAwal + per * monthsBetween(start, bulan);
  const sisa = a.harga - sudah;
  if (sisa <= 0) return 0;
  return Math.min(per, sisa);
}

/** Akumulasi penyusutan sampai akhir bulan tertentu (inklusif). */
export function akumulasiSampai(a: Aset, bulan: string, mulaiPembukuan: string): Rupiah {
  let total = a.akumulasiAwal;
  const start = bulanMulaiSusut(a, mulaiPembukuan);
  for (let m = start; m <= bulan; m = addMonths(m, 1)) total += susutBulan(a, m, mulaiPembukuan);
  return Math.min(total, a.harga);
}

/** Baris jurnal penyusutan untuk semua aset pada satu bulan. */
export function jurnalSusut(data: AppData, bulan: string): JournalLine[] {
  const lines: JournalLine[] = [];
  for (const a of data.aset) {
    const v = susutBulan(a, bulan, data.mulaiPembukuan);
    if (!v) continue;
    const m = AKUN_ASET[a.jenis];
    lines.push({ akun: m.beban!, unitId: a.unitId, debit: v, kredit: 0, asetId: a.id });
    lines.push({ akun: m.akumulasi!, unitId: a.unitId, debit: 0, kredit: v, asetId: a.id });
  }
  return lines;
}
