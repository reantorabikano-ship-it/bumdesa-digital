<script lang="ts">
  import { app } from '../../lib/data/store.svelte';
  import { LABEL_JENIS } from '../../lib/engine/transaksi';
  import TopBar from '../components/TopBar.svelte';
  import RiwayatList from '../components/RiwayatList.svelte';
  let cari = $state('');
  let bulan = $state('');
  let scope = $state('gabungan');
  let jenis = $state('');
</script>

<div class="page">
  <TopBar title="Riwayat transaksi" />
  <div class="grid-auto">
    <input placeholder="Cari keterangan, nomor, nama…" bind:value={cari} />
    <input type="month" bind:value={bulan} />
    <select bind:value={scope}><option value="gabungan">Semua unit</option>{#each app.data.unit as u (u.id)}<option value={u.id}>{u.nama}</option>{/each}</select>
    <select bind:value={jenis}><option value="">Semua jenis</option>{#each Object.entries(LABEL_JENIS) as [k, v] (k)}<option value={k}>{v}</option>{/each}</select>
  </div>
  <div class="card" style="margin-top:12px"><RiwayatList {cari} {bulan} {scope} {jenis} /></div>
</div>
