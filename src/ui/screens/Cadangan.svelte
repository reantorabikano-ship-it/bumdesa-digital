<script lang="ts">
  import { app, autoBackup, exportJSON, namaCadangan, parseBackup, persist, toast } from '../../lib/data/store.svelte';
  import { bacaCadanganInternal, daftarCadanganInternal, pilihFile, simpanDanBagikan } from '../../lib/data/files';
  import { tglIndo } from '../../lib/engine/util';
  import TopBar from '../components/TopBar.svelte';
  import { onMount } from 'svelte';

  let internal = $state<string[]>([]);
  onMount(async () => (internal = await daftarCadanganInternal()));

  async function bagikan() {
    try {
      await simpanDanBagikan(namaCadangan(), exportJSON(), 'application/json');
      app.data.cadanganTerakhir = new Date().toISOString();
      persist();
    } catch (e) { toast('Gagal: ' + (e as Error).message); }
  }
  async function pulihkanDari(text: string) {
    try {
      const d = parseBackup(text);
      const ringkas = `${d.profil.nama}: ${d.transaksi.length} transaksi, terakhir ${tglIndo([...d.transaksi].sort((a, b) => b.tanggal.localeCompare(a.tanggal))[0]?.tanggal ?? '')}`;
      if (!confirm('Pulihkan data ini? Data di HP sekarang akan DIGANTI.\n\n' + ringkas)) return;
      await autoBackup(true);
      app.data = d;
      persist();
      toast('Data berhasil dipulihkan');
    } catch (e) { toast((e as Error).message); }
  }
  async function dariFile() {
    const f = await pilihFile('.bumdesa,.json,application/json,application/octet-stream');
    if (f) pulihkanDari(await f.text());
  }
</script>

<div class="page">
  <TopBar title="Cadangan & pulihkan" />
  <div class="card">
    <h3>Buat cadangan</h3>
    <p class="muted">Simpan satu file <b>.bumdesa</b> berisi seluruh data, lalu kirim ke WhatsApp, email, Bluetooth, atau flashdisk. Lakukan minimal seminggu sekali.</p>
    <p class="small">Cadangan terakhir: {app.data.cadanganTerakhir ? tglIndo(app.data.cadanganTerakhir.slice(0, 10)) : 'belum pernah'}</p>
    <button class="block" onclick={bagikan}>📤 Buat & bagikan cadangan</button>
  </div>
  <div class="card">
    <h3>Pulihkan / pindah HP</h3>
    <p class="muted">Pilih file .bumdesa dari HP ini. Sebelum menimpa, aplikasi membuat cadangan otomatis data saat ini.</p>
    <button class="sec block" onclick={dariFile}>📥 Pilih file cadangan</button>
  </div>
  {#if internal.length}
    <div class="card">
      <h3>Cadangan otomatis di HP</h3>
      <ul class="list">{#each internal as n (n)}<li><span class="grow small">{n}</span><button class="ghost" onclick={async () => pulihkanDari(await bacaCadanganInternal(n))}>Pulihkan</button></li>{/each}</ul>
    </div>
  {/if}
</div>
