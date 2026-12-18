<script lang="ts">
  import DateInput from '../components/DateInput.svelte';
  import Select from '../components/Select.svelte';
  import { app } from '../../lib/data/store.svelte';
  import { LABEL_JENIS } from '../../lib/engine/transaksi';
  import TopBar from '../components/TopBar.svelte';
  import RiwayatList from '../components/RiwayatList.svelte';
  import Icon from '../components/Icon.svelte';
  let cari = $state('');
  let bulan = $state('');
  let scope = $state('gabungan');
  let jenis = $state('');
</script>

<div class="page">
  <TopBar title="Riwayat" large />
  <div class="search" style="margin-bottom:10px"><Icon name="search" size={17} class="ico" /><input class="input" type="search" placeholder="Cari keterangan, nomor, atau nama" bind:value={cari} /></div>
  <div class="filters">
    <DateInput mode="month" pill kosong="Semua bulan" bind:value={bulan} />
    {#if app.data.unit.length > 1}
      <Select pill label="Unit" bind:value={scope} options={[{ v: 'gabungan', l: 'Semua unit' }, ...app.data.unit.map((u) => ({ v: u.id, l: u.nama }))]} />
    {/if}
    <Select pill label="Jenis" bind:value={jenis} options={[{ v: '', l: 'Semua jenis' }, ...Object.entries(LABEL_JENIS).map(([k, v]) => ({ v: k, l: v }))]} />
    {#if bulan || jenis || scope !== 'gabungan'}<button class="link t-sub" onclick={() => { bulan = ''; jenis = ''; scope = 'gabungan'; }}>Hapus filter</button>{/if}
  </div>
  <RiwayatList {cari} {bulan} {scope} {jenis} />
</div>

<style>
  .filters { display: flex; flex-wrap: wrap; gap: 8px; padding-bottom: 18px; align-items: center; scrollbar-width: none; }
</style>
