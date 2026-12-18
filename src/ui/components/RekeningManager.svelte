<script lang="ts">
  import { app, mutate, toast } from '../../lib/data/store.svelte';
  import { tambahRekening } from '../../lib/engine/setup';
  import { PUSAT } from '../../lib/engine/types';
  import { unitName } from '../../lib/engine/ledger';

  let nama = $state('');
  let no = $state('');
  let jenis = $state<'bank' | 'tunai' | 'kecil'>('bank');
  let unitId = $state(PUSAT);

  function tambah() {
    if (!nama.trim()) return toast('Isi nama bank / kas');
    mutate((d) => { tambahRekening(d, { nama: nama.trim(), noRekening: no.trim() || undefined, jenis, unitId }); }, ['Tambah tempat uang', nama]);
    nama = ''; no = '';
  }
</script>

<p class="muted">Kas Tunai Kantor Pusat sudah ada. Tambahkan rekening bank (bank apa saja, berapa saja) atau kas terpisah untuk unit tertentu. Opsional.</p>
<ul class="list card">
  {#each app.data.tempatUang as k (k.id)}
    <li>
      <span style="font-size:1.4rem">{k.jenis === 'bank' ? '🏦' : '💵'}</span>
      <div class="grow"><div class="title">{k.nama}</div><div class="muted small">{k.akun} · {unitName(app.data, k.unitId)}{k.noRekening ? ' · ' + k.noRekening : ''}</div></div>
    </li>
  {/each}
</ul>
<div class="card">
  <div class="seg">
    <button class:on={jenis === 'bank'} onclick={() => (jenis = 'bank')}>Rekening bank</button>
    <button class:on={jenis === 'tunai'} onclick={() => (jenis = 'tunai')}>Kas tunai unit</button>
    <button class:on={jenis === 'kecil'} onclick={() => (jenis = 'kecil')}>Kas kecil</button>
  </div>
  <label class="field"><span>{jenis === 'bank' ? 'Nama bank' : 'Nama kas'}</span><input bind:value={nama} placeholder={jenis === 'bank' ? 'Contoh: BRI, BNI, BSI, Bank Jateng' : 'Contoh: Kas Toko'} /></label>
  {#if jenis === 'bank'}<label class="field"><span>Nomor rekening (opsional)</span><input bind:value={no} inputmode="numeric" /></label>{/if}
  <label class="field"><span>Dipegang oleh</span>
    <select bind:value={unitId}>
      {#each app.data.unit.filter((u) => u.aktif) as u (u.id)}<option value={u.id}>{u.nama}</option>{/each}
    </select>
  </label>
  <button class="block" onclick={tambah}>+ Tambah</button>
</div>
