import { ACC } from './coa';
import { AKUN_ASET, akumulasiSampai } from './aset';
import { aturanBerlaku } from './closing';
import { netByAccount, unitName, type Scope } from './ledger';
import { tagihanTerbuka } from './piutang';
import type { AppData, ISODate } from './types';
import { rupiah, tglIndo, ym } from './util';

export interface SeksiCalk {
  judul: string;
  paragraf?: string[];
  tabel?: { kepala: string[]; baris: (string | number)[][] };
}

/** Catatan atas Laporan Keuangan — struktur Bab VI.H (A–E), terisi otomatis dari data. */
export function calk(data: AppData, from: ISODate, to: ISODate, scope: Scope): SeksiCalk[] {
  const p = data.profil;
  const net = netByAccount(data, { to, scope });
  const v = (prefix: string) => [...net.entries()].filter(([k]) => k.startsWith(prefix)).reduce((s, [, x]) => s + x, 0);
  const aturan = aturanBerlaku(data, to);
  const units = data.unit.filter((u) => u.aktif);

  const out: SeksiCalk[] = [
    {
      judul: 'A. Pernyataan Kepatuhan',
      paragraf: [
        `Laporan keuangan ${p.nama || 'BUM Desa'} untuk periode ${tglIndo(from)} sampai dengan ${tglIndo(to)} disusun berdasarkan Keputusan Menteri Desa, Pembangunan Daerah Tertinggal, dan Transmigrasi Nomor 136 Tahun 2022 tentang Panduan Penyusunan Laporan Keuangan Badan Usaha Milik Desa.`,
      ],
    },
    {
      judul: 'B. Informasi Umum dan Dasar Penyusunan',
      paragraf: [
        `${p.nama} berkedudukan di ${[p.alamat, p.desa && (/^(desa|kelurahan)\s/i.test(p.desa) ? p.desa : 'Desa ' + p.desa), p.kecamatan && (/^kec(\.|amatan)?\s/i.test(p.kecamatan) ? p.kecamatan : 'Kecamatan ' + p.kecamatan), p.kabupaten && (/^(kab\.?|kabupaten|kota)\s/i.test(p.kabupaten) ? p.kabupaten.replace(/^kab\.?\s+/i, 'Kabupaten ') : 'Kabupaten ' + p.kabupaten)].filter(Boolean).join(', ')}${p.nomorPerdes ? ', didirikan berdasarkan ' + p.nomorPerdes : ''}. Pengurus: Direktur ${p.direktur || '-'}, Bendahara ${p.bendahara || '-'}${p.pengawas ? ', Pengawas ' + p.pengawas : ''}.`,
        `Unit usaha: ${units.map((u) => u.nama).join(', ')}. ${scope === 'gabungan' ? 'Laporan ini merupakan laporan gabungan Kantor Pusat dan seluruh unit usaha; akun Rekening Koran (RK) antar unit dieliminasi.' : 'Laporan ini untuk ' + unitName(data, scope) + '.'}`,
        'Laporan keuangan disusun dengan basis akrual dan konsep biaya historis, dalam mata uang Rupiah. Laporan arus kas disusun dengan metode langsung.',
      ],
    },
    {
      judul: 'C. Ringkasan Kebijakan Akuntansi Signifikan',
      paragraf: [
        'Kas dan setara kas terdiri atas kas tunai, kas kecil, dan saldo rekening bank yang dapat digunakan sewaktu-waktu.',
        `Piutang disajikan sebesar nilai yang dapat direalisasi setelah dikurangi penyisihan piutang tak tertagih. Penyisihan ditetapkan berdasarkan kualitas piutang: lancar ${data.tarifPiutang.persen[0]}%, kurang lancar ${data.tarifPiutang.persen[1]}%, diragukan ${data.tarifPiutang.persen[2]}%, dan macet ${data.tarifPiutang.persen[3]}% dari saldo akhir piutang.`,
        'Persediaan dicatat sebesar biaya perolehan. Harga pokok penjualan dihitung dari stok opname akhir periode atau dengan metode rata-rata tertimbang untuk unit yang mencatat stok per barang.',
        `Aset tetap dicatat sebesar harga perolehan dan disusutkan dengan metode garis lurus tanpa nilai residu, mulai bulan berikutnya setelah perolehan. Masa manfaat: ${Object.values(AKUN_ASET).filter((a) => a.masaTahun).map((a) => `${a.label} ${a.masaTahun} tahun`).join('; ')}. Tanah tidak disusutkan.`,
        'Pendapatan diakui pada saat barang diserahkan atau jasa diberikan; beban diakui pada saat terjadinya.',
        aturan
          ? `Pembagian hasil usaha mengikuti ${aturan.nomorDokumen || 'AD/ART'} (berlaku sejak ${tglIndo(aturan.berlakuMulai)}), dilakukan ${aturan.frekuensi}: ${aturan.pos.map((x) => `${x.nama} ${x.persen}%`).join(', ')}.${aturan.tutupRugiDulu ? ' Laba terlebih dahulu digunakan untuk menutup akumulasi rugi.' : ''}`
          : 'Ketentuan pembagian hasil usaha mengikuti AD/ART BUM Desa.',
        ...(p.kebijakanTambahan ? [p.kebijakanTambahan] : []),
      ],
    },
  ];

  // D. Rincian pos
  const kas = data.tempatUang.map((k) => [k.nama, rupiah(net.get(k.akun) ?? 0)]);
  const piut = tagihanTerbuka(data, ACC.PIUTANG_USAHA, to).filter((o) => scope === 'gabungan' || o.unitId === scope);
  const utang = tagihanTerbuka(data, ACC.UTANG_USAHA, to).filter((o) => scope === 'gabungan' || o.unitId === scope);
  const aset = data.aset.filter((a) => (scope === 'gabungan' || a.unitId === scope) && a.tanggalPerolehan <= to && (!a.tanggalLepas || a.tanggalLepas > to));
  const bulan = ym(to);
  out.push({ judul: 'D. Rincian Pos-pos Laporan Keuangan' });
  out.push({ judul: 'D.1 Kas dan Setara Kas', tabel: { kepala: ['Tempat uang', 'Saldo'], baris: [...kas, ['Jumlah', rupiah(v('1.1.01.') + v('1.1.02.'))]] } });
  out.push({ judul: 'D.2 Piutang', tabel: { kepala: ['Pelanggan', 'Jatuh tempo', 'Saldo'], baris: [...piut.map((o) => [o.pihak, tglIndo(o.jatuhTempo), rupiah(o.sisa)]), ['Penyisihan piutang tak tertagih', '', rupiah(v('1.1.04.'))], ['Nilai bersih', '', rupiah(v('1.1.03.') + v('1.1.04.'))]] } });
  out.push({ judul: 'D.3 Persediaan', tabel: { kepala: ['Unit', 'Nilai'], baris: units.filter((u) => u.sifat === 'dagang' || u.sifat === 'produksi').map((u) => [u.nama, rupiah([...netByAccount(data, { to, scope: u.id }).entries()].filter(([k]) => k.startsWith('1.1.05.')).reduce((s, [, x]) => s + x, 0))]) } });
  out.push({
    judul: 'D.4 Aset Tetap',
    tabel: { kepala: ['Aset', 'Diperoleh', 'Harga perolehan', 'Akumulasi penyusutan', 'Nilai buku'], baris: aset.map((a) => { const ak = akumulasiSampai(a, bulan, data.mulaiPembukuan); return [a.nama, tglIndo(a.tanggalPerolehan), rupiah(a.harga), rupiah(ak), rupiah(a.harga - ak)]; }) },
    paragraf: ['Akumulasi penyusutan pada tabel adalah perhitungan sampai akhir periode; jumlah di neraca mengikuti penyusutan yang telah dibukukan saat tutup bulan.'],
  });
  out.push({ judul: 'D.5 Utang', tabel: { kepala: ['Kepada', 'Jatuh tempo', 'Saldo'], baris: [...utang.map((o) => [o.pihak, tglIndo(o.jatuhTempo), rupiah(o.sisa)]), ['Utang bagi hasil kepada desa', '', rupiah(-(net.get(ACC.UTANG_BH_DESA) ?? 0))], ['Utang bagi hasil kepada masyarakat', '', rupiah(-(net.get(ACC.UTANG_BH_MASY) ?? 0))], ['Utang jangka panjang', '', rupiah(-v('2.2.'))]] } });
  out.push({ judul: 'D.6 Ekuitas', tabel: { kepala: ['Pos', 'Saldo'], baris: [['Penyertaan modal desa', rupiah(-v('3.1.01.'))], ['Penyertaan modal masyarakat', rupiah(-v('3.1.02.'))], ['Modal donasi/sumbangan', rupiah(-v('3.4.'))]] } });
  out.push({ judul: 'E. Pengungkapan Lain', paragraf: [p.pengungkapanLain || 'Tidak ada pengungkapan lain yang material.'] });
  return out;
}
