<script lang="ts">
  import { app } from '../../lib/data/store.svelte';
  import { tglIndo } from '../../lib/engine/util';
  import { push } from '../nav.svelte';

  const grup: { judul: string; item: { s: string; ikon: string; nama: string; ket: string; tampil?: () => boolean }[] }[] = [
    {
      judul: 'Pembukuan',
      item: [
        { s: 'riwayat', ikon: '🧾', nama: 'Riwayat transaksi', ket: 'Cari, ubah, atau batalkan transaksi' },
        { s: 'akhir-periode', ikon: '📅', nama: 'Akhir bulan & tutup buku', ket: 'Stok opname, penyusutan, bagi hasil' },
        { s: 'piutang', ikon: '🤝', nama: 'Piutang & utang', ket: 'Tagihan pelanggan dan kewajiban' },
        { s: 'aset', ikon: '🏗️', nama: 'Aset tetap', ket: 'Daftar aset dan penyusutan' },
        { s: 'barang', ikon: '📦', nama: 'Daftar barang', ket: 'Stok per barang (opsional)', tampil: () => app.data.unit.some((u) => u.aktif && u.modeStok === 'barang') },
      ],
    },
    {
      judul: 'Data',
      item: [
        { s: 'cadangan', ikon: '💾', nama: 'Cadangan & pulihkan', ket: 'Simpan file .bumdesa, pindah HP' },
        { s: 'impor', ikon: '📥', nama: 'Impor dari Excel', ket: 'Masukkan catatan lama sekaligus' },
      ],
    },
    {
      judul: 'Pengaturan',
      item: [
        { s: 'pengaturan', ikon: '⚙️', nama: 'Pengaturan', ket: 'Profil, unit, rekening, kategori, PIN' },
        { s: 'aturan', ikon: '📜', nama: 'Aturan AD/ART', ket: 'Persentase pembagian laba' },
        { s: 'saldo-awal', ikon: '📚', nama: 'Saldo awal', ket: 'Data awal saat mulai memakai aplikasi' },
        { s: 'panduan', ikon: '❓', nama: 'Panduan', ket: 'Cara memakai aplikasi' },
      ],
    },
  ];
</script>

<div class="page">
  <div class="topbar"><h1>Lainnya</h1></div>
  <div class="card hero">
    <div class="small" style="opacity:.85">BUM Desa</div>
    <h2 style="margin:2px 0">{app.data.profil.nama}</h2>
    <div class="small" style="opacity:.85">{app.data.profil.desa ? 'Desa ' + app.data.profil.desa : ''}{app.data.profil.kabupaten ? ', ' + app.data.profil.kabupaten : ''}</div>
    <div class="small" style="opacity:.85;margin-top:6px">Cadangan terakhir: {app.data.cadanganTerakhir ? tglIndo(app.data.cadanganTerakhir.slice(0, 10)) : 'belum pernah'}</div>
  </div>
  {#each grup as g (g.judul)}
    <div class="card">
      <h3>{g.judul}</h3>
      <ul class="list">
        {#each g.item.filter((i) => !i.tampil || i.tampil()) as i (i.s)}
          <li onclick={() => push(i.s)} role="button" tabindex="0" onkeydown={(e) => e.key === 'Enter' && push(i.s)}>
            <span style="font-size:1.3rem">{i.ikon}</span>
            <div class="grow"><div class="title">{i.nama}</div><div class="muted small">{i.ket}</div></div>
            <span class="muted">›</span>
          </li>
        {/each}
      </ul>
    </div>
  {/each}
  <p class="muted small" style="text-align:center">BUM Desa Digital v{__APP_VERSION__} · berjalan sepenuhnya offline<br />Format laporan mengacu Kepmendesa PDTT No. 136 Tahun 2022</p>
</div>
