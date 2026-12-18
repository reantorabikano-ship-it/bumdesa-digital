<script lang="ts">
  import readXlsxFile from 'read-excel-file/browser';
  import { app, imporTemplate, toast } from '../../lib/data/store.svelte';
  import { pilihFile, simpanDanBagikan } from '../../lib/data/files';
  import { PROFIL_BARIS, adaSetup, bacaTemplate, type HasilTemplate } from '../../lib/engine/imporTemplate';
  import { ringkasSaldoAwal } from '../../lib/engine/saldoAwal';
  import { buatTemplateImpor } from '../../lib/export/templateImpor';
  import { rupiah, tglIndo } from '../../lib/engine/util';
  import { konfirmasi } from '../lib/dialog.svelte';
  import TopBar from '../components/TopBar.svelte';
  import Icon from '../components/Icon.svelte';
  import IconBox from '../components/IconBox.svelte';
  import { back } from '../nav.svelte';

  let { onSelesai, onback }: { onSelesai?: () => void; onback?: () => void } = $props();
  let hasil = $state<HasilTemplate | null>(null);
  let namaFile = $state('');
  let sibuk = $state(false);
  let sibukT = $state(false);
  let lihatSemua = $state(false);

  const tx = $derived(hasil?.transaksi ?? []);
  const masuk = $derived(tx.filter((t) => t.tx.jenis === 'masuk').reduce((s, t) => s + t.tx.nominal, 0));
  const keluar = $derived(tx.filter((t) => t.tx.jenis === 'keluar').reduce((s, t) => s + t.tx.nominal, 0));
  const ditebak = $derived(tx.filter((t) => t.tebak));
  const sa = $derived(hasil?.saldoAwal ? ringkasSaldoAwal(hasil.saldoAwal) : null);
  const st = $derived(hasil?.setup);
  const adaIsi = $derived(!!hasil && (tx.length > 0 || !!hasil.saldoAwal || hasil.barang.length > 0 || adaSetup(hasil.setup)));
  const profilDiubah = $derived(st ? PROFIL_BARIS.filter(([k]) => (k === 'mulai' ? !!st.mulai : k in st.profil)).map(([, l]) => l) : []);
  const sudahAdaSA = $derived(app.data.transaksi.some((t) => t.jenis === 'saldo_awal' && !t.batal));
  const kat = (id?: string) => app.data.kategori.find((k) => k.id === id)?.nama ?? '';

  async function unduhTemplate() {
    sibukT = true;
    try {
      const blob = await buatTemplateImpor($state.snapshot(app.data) as never);
      await simpanDanBagikan('Template-Impor-BUM-Desa.xlsx', blob, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    } catch (e) {
      toast('Gagal membuat template: ' + (e as Error).message);
    } finally { sibukT = false; }
  }

  async function pilih() {
    const f = await pilihFile('.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    if (!f) return;
    sibuk = true;
    try {
      const sheets = await readXlsxFile(f);
      hasil = bacaTemplate(app.data, sheets as never);
      namaFile = f.name;
      lihatSemua = false;
      if (!adaIsi && !hasil.masalah.length) toast('File ini belum berisi data');
    } catch (e) {
      hasil = null;
      toast('Gagal membaca file: ' + (e as Error).message);
    } finally { sibuk = false; }
  }

  async function simpan() {
    if (!hasil) return;
    if (hasil.saldoAwal && sudahAdaSA && !(await konfirmasi({ judul: 'Ganti saldo awal?', pesan: 'Saldo awal yang sudah ada di aplikasi akan diganti dengan isi file ini.', ok: 'Ganti' }))) return;
    try {
      imporTemplate($state.snapshot(hasil) as HasilTemplate);
      const s = hasil.setup;
      const bag = [profilDiubah.length && 'profil', s.unitBaru.length && `${s.unitBaru.length} unit`, s.kasBaru.length && `${s.kasBaru.length} kas`, s.aturan && 'aturan AD/ART', tx.length && `${tx.length} transaksi`, hasil.saldoAwal && 'saldo awal', hasil.barang.length && `${hasil.barang.length} barang`].filter(Boolean).join(', ');
      toast(`Berhasil diimpor: ${bag}`);
      if (onSelesai) onSelesai();
      else back();
    } catch (e) {
      toast('Gagal impor: ' + (e as Error).message);
    }
  }
</script>

<div class="page">
  <TopBar title="Impor dari Excel" large {onback} />
  <p class="t-sub muted" style="margin:-4px 4px 22px;line-height:1.5">Pindahkan pembukuan lama sekaligus. Isi template di Excel dengan salin-tempel dari buku kas lama, lalu impor di sini.</p>

  <div class="section">
    <div class="section-head">1 · Unduh template</div>
    <div class="group ic">
      <button class="row tap" onclick={unduhTemplate} disabled={sibukT}>
        <IconBox name="file-spreadsheet" tone="green" />
        <div class="main"><div class="title">{sibukT ? 'Menyiapkan…' : 'Template Excel BUM Desa'}</div><div class="sub wrap">Profil, Unit usaha, Kas & rekening, Aturan AD/ART, Buku Kas, Saldo awal, Piutang & Utang, Aset, Barang</div></div>
        <Icon name="share-2" size={18} class="chev" />
      </button>
    </div>
    <div class="section-foot">Template sudah terisi data BUM Desa ini. Unit dan kas yang Anda tambahkan di Excel langsung muncul sebagai pilihan di sheet lain. Isi sheet yang diperlukan saja.</div>
  </div>

  <div class="section">
    <div class="section-head">2 · Impor file yang sudah diisi</div>
    <div class="group ic">
      <button class="row tap" onclick={pilih} disabled={sibuk}>
        <IconBox name="download" tone="blue" />
        <div class="main"><div class="title">{sibuk ? 'Membaca file…' : namaFile ? 'Pilih file lain' : 'Pilih file .xlsx'}</div>{#if namaFile}<div class="sub">{namaFile}</div>{/if}</div>
        <Icon name="chevron-right" size={18} class="chev" />
      </button>
    </div>
  </div>

  {#if hasil}
    <div class="section">
      <div class="section-head">3 · Periksa sebelum disimpan</div>
      <div class="group ic">
        {#if profilDiubah.length}
          <div class="row"><IconBox name="building" tone="gray" /><div class="main"><div class="title">Profil diperbarui</div><div class="sub wrap">{profilDiubah.join(', ')}{st?.mulai ? ` · mulai ${tglIndo(st.mulai)}` : ''}</div></div></div>
        {/if}
        {#if st?.unitBaru.length || st?.unitUbah.length}
          <div class="row"><IconBox name="store" tone="orange" /><div class="main"><div class="title">{st.unitBaru.length} unit usaha baru</div><div class="sub wrap">{st.unitBaru.map((u) => u.nama).join(', ') || 'Cara catat stok diperbarui'}</div></div></div>
        {/if}
        {#if st?.kasBaru.length || st?.kasUbah.length}
          <div class="row"><IconBox name="wallet" tone="green" /><div class="main"><div class="title">{st.kasBaru.length} kas/rekening baru</div><div class="sub wrap">{st.kasBaru.map((k) => k.nama).join(', ') || 'Nomor rekening diperbarui'}</div></div></div>
        {/if}
        {#if st?.aturan}
          <div class="row"><IconBox name="percent" tone="indigo" /><div class="main"><div class="title">Aturan pembagian laba</div><div class="sub wrap">{st.aturan.pos.map((x) => `${x.nama} ${x.persen}%`).join(' · ')}</div></div></div>
        {/if}
        {#if tx.length}
          <div class="row"><IconBox name="book-open" tone="green" /><div class="main"><div class="title">{tx.length} transaksi</div><div class="sub wrap">Masuk {rupiah(masuk)} · Keluar {rupiah(keluar)}</div></div></div>
        {/if}
        {#if hasil.saldoAwal && sa}
          <div class="row"><IconBox name="scale" tone="blue" /><div class="main"><div class="title">Saldo awal</div><div class="sub wrap">Aset {rupiah(sa.aset)} · Kewajiban {rupiah(sa.kewajiban)} · Saldo laba {rupiah(sa.saldoLabaPenyeimbang)}</div></div></div>
          {#if hasil.saldoAwal.piutang.length || hasil.saldoAwal.utang.length}
            <div class="row"><IconBox name="handshake" tone="orange" /><div class="main"><div class="title">{hasil.saldoAwal.piutang.length} piutang · {hasil.saldoAwal.utang.length} utang</div><div class="sub">Bagian dari saldo awal</div></div></div>
          {/if}
          {#if hasil.saldoAwal.aset.length}
            <div class="row"><IconBox name="building-2" tone="indigo" /><div class="main"><div class="title">{hasil.saldoAwal.aset.length} aset tetap</div><div class="sub">Nilai buku {rupiah(hasil.saldoAwal.aset.reduce((s, a) => s + a.harga - a.akumulasi, 0))}</div></div></div>
          {/if}
        {/if}
        {#if hasil.barang.length}
          <div class="row"><IconBox name="package" tone="yellow" /><div class="main"><div class="title">{hasil.barang.length} barang</div><div class="sub">Didaftarkan ke unit masing-masing</div></div></div>
        {/if}
        {#if !adaIsi}
          <div class="row"><IconBox name="circle-help" tone="gray" /><div class="main"><div class="title">Belum ada data yang bisa diimpor</div></div></div>
        {/if}
      </div>
      {#if hasil.saldoAwal && sudahAdaSA}<div class="section-foot">Saldo awal yang sudah ada akan diganti.</div>{/if}
    </div>

    {#if hasil.masalah.length}
      <div class="section">
        <div class="section-head" style="color:var(--red)">{hasil.masalah.length} baris perlu diperbaiki</div>
        <div class="group">
          {#each hasil.masalah.slice(0, lihatSemua ? undefined : 20) as m, i (i)}
            <div class="row"><div class="main"><div class="sub">{m.sheet} · baris {m.baris}</div><div class="title wrap" style="font-size:15px">{m.pesan}</div></div></div>
          {/each}
        </div>
        <div class="section-foot">Baris ini dilewati. Perbaiki di Excel lalu impor ulang, atau simpan yang sudah benar sekarang.{#if hasil.masalah.length > 20 && !lihatSemua} <button class="link" onclick={() => (lihatSemua = true)}>Tampilkan semua</button>{/if}</div>
      </div>
    {/if}

    {#if ditebak.length}
      <div class="section">
        <div class="section-head">Kategori ditebak dari uraian · {ditebak.length}</div>
        <div class="group">
          {#each ditebak.slice(0, 30) as t (t.baris)}
            <div class="row"><div class="main"><div class="title">{t.tx.keterangan}</div><div class="sub">{tglIndo(t.tx.tanggal)} · baris {t.baris}</div></div><span class="badge">{kat(t.tx.kategoriId)}</span></div>
          {/each}
        </div>
        <div class="section-foot">{ditebak.length > 30 ? `Dan ${ditebak.length - 30} lainnya. ` : ''}Bila ada yang keliru, isi kolom Kategori di Excel lalu impor ulang, atau ubah transaksinya setelah impor.</div>
      </div>
    {/if}

    {#if adaIsi}
      <button class="btn block" onclick={simpan}>Simpan ke aplikasi</button>
    {/if}
  {/if}
</div>
