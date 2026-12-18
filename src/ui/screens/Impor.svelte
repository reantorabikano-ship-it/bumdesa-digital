<script lang="ts">
  import readXlsxFile from 'read-excel-file/browser';
  import writeXlsxFile from 'write-excel-file/browser';
  import { app, imporTransaksi, toast } from '../../lib/data/store.svelte';
  import { pilihFile, simpanDanBagikan } from '../../lib/data/files';
  import { bacaBarisImpor, KHUSUS_BOLEH, KOLOM_IMPOR, type BarisImpor } from '../../lib/engine/impor';
  import { rupiah, tglIndo, today } from '../../lib/engine/util';
  import TopBar from '../components/TopBar.svelte';
  import { back } from '../nav.svelte';

  let hasil = $state<BarisImpor[] | null>(null);
  let namaFile = $state('');
  let sibuk = $state(false);

  const ok = $derived(hasil?.filter((h) => h.tx) ?? []);
  const salah = $derived(hasil?.filter((h) => h.error) ?? []);

  async function unduhTemplate() {
    const d = app.data;
    const b = (v: string) => ({ value: v, fontWeight: 'bold' as const });
    const kas = d.tempatUang.find((k) => k.aktif)?.nama ?? 'Kas Tunai';
    const unit = d.unit.find((u) => u.aktif)?.nama ?? 'Kantor Pusat';
    const km = d.kategori.find((k) => k.aktif && k.arah === 'masuk' && !k.khusus)?.nama ?? '';
    const kk = d.kategori.find((k) => k.aktif && k.arah === 'keluar' && !k.khusus)?.nama ?? '';
    const contoh = [
      [today(), 'Masuk', km, unit, kas, 150000, 'Contoh: penjualan harian', ''],
      [today(), 'Keluar', kk, unit, kas, 50000, 'Contoh: beli ATK', ''],
    ];
    const transaksi = [KOLOM_IMPOR.map(b), ...contoh.map((r) => r.map((v) => (typeof v === 'number' ? { value: v, type: Number } : { value: v })))];
    const daftar = (judul: string, isi: string[]) => [[b(judul)], ...isi.map((v) => [{ value: v }]), []];
    const petunjuk = [
      [b('Petunjuk pengisian')],
      [{ value: 'Isi sheet TRANSAKSI mulai baris 2. Hapus baris contoh sebelum impor.' }],
      [{ value: 'Tanggal: format tanggal Excel, atau teks yyyy-mm-dd / dd/mm/yyyy.' }],
      [{ value: 'Jenis: Masuk atau Keluar. Nominal: angka tanpa titik/Rp.' }],
      [{ value: 'Unit dan Kas boleh kosong (memakai unit pertama dan kas tunai).' }],
      [{ value: 'Pihak wajib untuk pelunasan piutang dan bayar utang.' }],
      [],
      ...daftar('Kategori uang masuk', d.kategori.filter((k) => k.aktif && k.arah === 'masuk' && KHUSUS_BOLEH.includes(k.khusus)).map((k) => k.nama)),
      ...daftar('Kategori uang keluar', d.kategori.filter((k) => k.aktif && k.arah === 'keluar' && KHUSUS_BOLEH.includes(k.khusus)).map((k) => k.nama)),
      ...daftar('Unit usaha', d.unit.filter((u) => u.aktif).map((u) => u.nama)),
      ...daftar('Kas / rekening', d.tempatUang.filter((k) => k.aktif).map((k) => k.nama)),
    ];
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const blob = await (writeXlsxFile as any)([
        { sheet: 'TRANSAKSI', data: transaksi, columns: [{ width: 14 }, { width: 10 }, { width: 30 }, { width: 20 }, { width: 20 }, { width: 14 }, { width: 40 }, { width: 20 }] },
        { sheet: 'PETUNJUK', data: petunjuk, columns: [{ width: 70 }] },
      ]).toBlob();
      await simpanDanBagikan('Template-Impor-BUMDesa.xlsx', blob, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    } catch (e) { toast('Gagal membuat template: ' + (e as Error).message); }
  }

  async function pilih() {
    const f = await pilihFile('.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    if (!f) return;
    sibuk = true;
    try {
      const sheets = await readXlsxFile(f);
      const sh = sheets.find((s) => s.sheet.trim().toUpperCase() === 'TRANSAKSI') ?? sheets[0];
      if (!sh) throw new Error('File kosong');
      hasil = bacaBarisImpor(app.data, sh.data);
      namaFile = f.name;
      if (!hasil.length) toast('Tidak ada baris transaksi di file');
    } catch (e) {
      hasil = null;
      toast('Gagal membaca file: ' + (e as Error).message);
    } finally { sibuk = false; }
  }

  function simpan() {
    try {
      imporTransaksi(ok.map((h) => h.tx!));
      toast(`${ok.length} transaksi berhasil diimpor`);
      back();
    } catch (e) { toast('Gagal impor: ' + (e as Error).message); }
  }
  const kat = (id?: string) => app.data.kategori.find((k) => k.id === id)?.nama ?? '';
</script>

<div class="page">
  <TopBar title="Impor dari Excel" />
  <div class="card">
    <h3>1. Unduh template</h3>
    <p class="muted">Template sudah berisi daftar kategori, unit, dan kas milik BUM Desa ini. Cocok untuk memindahkan catatan lama dari buku kas atau Excel. Bekerja tanpa internet.</p>
    <button class="sec block" onclick={unduhTemplate}>📄 Unduh template Excel</button>
  </div>
  <div class="card">
    <h3>2. Pilih file yang sudah diisi</h3>
    <button class="block" onclick={pilih} disabled={sibuk}>{sibuk ? 'Membaca…' : '📥 Pilih file .xlsx'}</button>
    <p class="muted small">Penjualan barang per item, pembelian aset, dan angsuran pinjaman dicatat lewat menu Catat agar rinciannya lengkap.</p>
  </div>
  {#if hasil}
    <div class="card">
      <h3>3. Periksa hasil: {namaFile}</h3>
      <p><b>{ok.length}</b> baris siap ({rupiah(ok.reduce((s, h) => s + (h.tx?.nominal ?? 0), 0))}){#if salah.length}, <b style="color:var(--merah)">{salah.length}</b> baris bermasalah dan akan dilewati{/if}.</p>
      {#if salah.length}
        <div class="notice err"><ul class="small" style="margin:0;padding-left:18px">{#each salah.slice(0, 30) as s (s.baris)}<li>Baris {s.baris}: {s.error}</li>{/each}{#if salah.length > 30}<li>…dan {salah.length - 30} lainnya</li>{/if}</ul></div>
      {/if}
      {#if ok.length}
        <ul class="list">
          {#each ok.slice(0, 50) as h (h.baris)}
            <li><div class="grow"><div class="title">{h.tx!.keterangan}</div><div class="muted small">{tglIndo(h.tx!.tanggal)} · {kat(h.tx!.kategoriId)}</div></div><b style="color:{h.tx!.jenis === 'masuk' ? 'var(--hijau)' : 'var(--merah)'}">{h.tx!.jenis === 'masuk' ? '+' : '−'}{rupiah(h.tx!.nominal ?? 0)}</b></li>
          {/each}
        </ul>
        {#if ok.length > 50}<p class="muted small">…dan {ok.length - 50} transaksi lainnya</p>{/if}
        <button class="block" onclick={simpan}>✅ Simpan {ok.length} transaksi</button>
      {/if}
    </div>
  {/if}
</div>
