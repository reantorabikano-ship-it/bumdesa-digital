<script lang="ts">
  import { app, mutate, toast } from '../../lib/data/store.svelte';
  import { KATALOG_USAHA } from '../../lib/engine/catalog';
  import { tambahUnit } from '../../lib/engine/setup';
  import { PUSAT } from '../../lib/engine/types';

  let pilih = $state('');
  let nama = $state('');
  let sifat = $state<'dagang' | 'jasa' | 'produksi'>('jasa');

  function tambah() {
    const kat = KATALOG_USAHA.find((k) => k.key === pilih);
    const n = nama.trim() || kat?.nama || '';
    if (!n) return toast('Isi nama unit usaha');
    mutate((d) => { tambahUnit(d, { nama: n, katalog: kat?.key, sifat }); }, ['Tambah unit', n]);
    nama = ''; pilih = '';
  }
  const units = $derived(app.data.unit.filter((u) => u.id !== PUSAT));
</script>

<p class="muted">Unit usaha bersifat opsional dan jumlahnya bebas. Pilih dari katalog (mengikuti akun pendapatan Kepmendesa) atau buat sendiri.</p>
{#if units.length}
  <ul class="list card">
    {#each units as u (u.id)}
      <li>
        <span style="font-size:1.4rem">{KATALOG_USAHA.find((k) => k.key === u.katalog)?.ikon ?? '🏷️'}</span>
        <div class="grow"><div class="title">{u.nama}</div><div class="muted small">{u.sifat} · {u.aktif ? 'aktif' : 'nonaktif'}</div></div>
        <button class="ghost" onclick={() => mutate((d) => { const x = d.unit.find((v) => v.id === u.id)!; x.aktif = !x.aktif; })}>{u.aktif ? 'Nonaktifkan' : 'Aktifkan'}</button>
      </li>
    {/each}
  </ul>
{/if}

<div class="grid-3">
  {#each KATALOG_USAHA as k (k.key)}
    <button class="tile" class:on={pilih === k.key} onclick={() => { pilih = pilih === k.key ? '' : k.key; nama = pilih ? k.nama : ''; }}>
      <span class="ico">{k.ikon}</span>{k.nama}
    </button>
  {/each}
  <button class="tile" class:on={pilih === 'custom'} onclick={() => { pilih = 'custom'; nama = ''; }}><span class="ico">✍️</span>Buat sendiri</button>
</div>
{#if pilih}
  <div class="card" style="margin-top:12px">
    <label class="field"><span>Nama unit</span><input bind:value={nama} placeholder="Contoh: Unit Toko Sembako" /></label>
    {#if pilih === 'custom'}
      <div class="seg">
        <button class:on={sifat === 'dagang'} onclick={() => (sifat = 'dagang')}>Dagang</button>
        <button class:on={sifat === 'jasa'} onclick={() => (sifat = 'jasa')}>Jasa</button>
        <button class:on={sifat === 'produksi'} onclick={() => (sifat = 'produksi')}>Produksi</button>
      </div>
    {/if}
    <button class="block" onclick={tambah}>+ Tambah unit</button>
  </div>
{/if}
