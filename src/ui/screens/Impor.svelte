<script lang="ts">
  import readXlsxFile from 'read-excel-file/browser';
  import writeXlsxFile from 'write-excel-file/browser';
  import { app, imporTransaksi, toast } from '../../lib/data/store.svelte';
  import { pilihFile, simpanDanBagikan } from '../../lib/data/files';
  import { bacaBarisImpor, KHUSUS_BOLEH, KOLOM_IMPOR, type BarisImpor } from '../../lib/engine/impor';
  import { rupiah, tglIndo, today } from '../../lib/engine/util';
  import TopBar from '../components/TopBar.svelte';
  import { back } from '../nav.svelte';
  import Icon from '../components/Icon.svelte';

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
  let sibukT = $state(false);
  const kat = (id?: string) => app.data.kategori.find((k) => k.id === id)?.nama ?? '';
</script>

<div class="page">
  <TopBar title="Impor dari Excel" large />
  <p class="t-sub muted" style="margin:-4px 4px 20px;line-height:1.5">Pindahkan catatan lama dari buku kas atau Excel sekaligus. Semua diproses di HP, tanpa internet.</p>

  <div class="section">
    <div class="section-head">Langkah 1</div>
    <div class="group">
      <button class="row tap" onclick={async () => { sibukT = true; try { await unduhTemplate(); } finally { sibukT = false; } }} disabled={sibukT}>
        <Icon name="file-spreadsheet" size={22} class="accent" />
        <div class="main"><div class="title accent">{sibukT ? 'Menyiapkan…' : 'Unduh template Excel'}</div><div class="sub wrap">Berisi daftar kategori, unit, dan kas milik BUM Desa ini</div></div>
      </button>
    </div>
  </div>

  <div class="section">
    <div class="section-head">Langkah 2</div>
    <div class="group">
      <button class="row tap" onclick={pilih} disabled={sibuk}>
        <Icon name="download" size={22} class="accent" />
        <div class="main"><div class="title accent">{sibuk ? 'Membaca file…' : 'Pilih file yang sudah diisi'}</div><div class="sub">Format .xlsx</div></div>
      </button>
    </div>
    <div class="section-foot">Penjualan per barang, pembelian aset, dan angsuran pinjaman sebaiknya dicatat lewat menu Catat agar rinciannya lengkap.</div>
  </div>

  {#if hasil}
    <div class="section">
      <div class="section-head">Langkah 3 · Periksa {namaFile}</div>
      <div class="card">
        <div class="hstack"><Icon name="circle-check" size={22} class="pos" /><span class="t-head">{ok.length} transaksi siap</span><span class="spacer"></span><span class="num muted">{rupiah(ok.reduce((s, h) => s + (h.tx?.nominal ?? 0), 0))}</span></div>
        {#if salah.length}<div class="hstack" style="margin-top:8px"><Icon name="triangle-alert" size={22} class="neg" /><span class="t-sub">{salah.length} baris bermasalah akan dilewati</span></div>{/if}
      </div>
    </div>
    {#if salah.length}
      <div class="section">
        <div class="section-head">Baris bermasalah</div>
        <div class="group">
          {#each salah.slice(0, 30) as s (s.baris)}<div class="row"><span class="badge red">Baris {s.baris}</span><span class="main t-sub wrap">{s.error}</span></div>{/each}
        </div>
        {#if salah.length > 30}<div class="section-foot">Dan {salah.length - 30} baris lainnya.</div>{/if}
      </div>
    {/if}
    {#if ok.length}
      <div class="section">
        <div class="section-head">Pratinjau</div>
        <div class="group">
          {#each ok.slice(0, 50) as h (h.baris)}
            <div class="row"><div class="main"><div class="title">{h.tx!.keterangan}</div><div class="sub">{tglIndo(h.tx!.tanggal)} · {kat(h.tx!.kategoriId)}</div></div><b class="num" class:pos={h.tx!.jenis === 'masuk'}>{h.tx!.jenis === 'masuk' ? '+' : '−'}{rupiah(h.tx!.nominal ?? 0)}</b></div>
          {/each}
        </div>
        {#if ok.length > 50}<div class="section-foot">Dan {ok.length - 50} transaksi lainnya.</div>{/if}
      </div>
      <button class="btn block" onclick={simpan}>Simpan {ok.length} transaksi</button>
    {/if}
  {/if}
</div>
