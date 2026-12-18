<script lang="ts">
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
    <label class="pill" class:on={!!bulan}><Icon name="calendar" size={15} /><input type="month" bind:value={bulan} aria-label="Bulan" />{#if !bulan}<span>Semua bulan</span>{/if}</label>
    {#if app.data.unit.length > 1}
      <label class="pill" class:on={scope !== 'gabungan'}><select bind:value={scope} aria-label="Unit"><option value="gabungan">Semua unit</option>{#each app.data.unit as u (u.id)}<option value={u.id}>{u.nama}</option>{/each}</select><Icon name="chevron-down" size={14} /></label>
    {/if}
    <label class="pill" class:on={!!jenis}><select bind:value={jenis} aria-label="Jenis"><option value="">Semua jenis</option>{#each Object.entries(LABEL_JENIS) as [k, v] (k)}<option value={k}>{v}</option>{/each}</select><Icon name="chevron-down" size={14} /></label>
    {#if bulan || jenis || scope !== 'gabungan'}<button class="link t-sub" onclick={() => { bulan = ''; jenis = ''; scope = 'gabungan'; }}>Hapus filter</button>{/if}
  </div>
  <RiwayatList {cari} {bulan} {scope} {jenis} />
</div>

<style>
  .filters { display: flex; flex-wrap: wrap; gap: 8px; padding-bottom: 18px; align-items: center; scrollbar-width: none; }
  .pill { position: relative; flex: none; display: inline-flex; align-items: center; gap: 6px; height: 34px; padding: 0 12px; border-radius: 17px; background: var(--bg-2); color: var(--label); font-size: 14px; font-weight: 500; box-shadow: var(--shadow-1); }
  .pill.on { background: var(--accent-tint); color: var(--accent); }
  .pill select, .pill input { border: 0; background: none; color: inherit; font: inherit; appearance: none; -webkit-appearance: none; outline: none; padding: 0; }
  .pill input[type='month'] { width: 104px; }
  .pill input[type='month']::-webkit-calendar-picker-indicator { position: absolute; inset: 0; width: auto; height: auto; opacity: 0; cursor: pointer; }
  .pill select { field-sizing: content; max-width: 128px; text-overflow: ellipsis; white-space: nowrap; overflow: hidden; }
  .pill span { position: absolute; left: 33px; pointer-events: none; background: inherit; padding-right: 10px; }
</style>
