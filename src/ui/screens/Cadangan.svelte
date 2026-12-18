<script lang="ts">
  import { app, autoBackup, exportJSON, namaCadangan, parseBackup, persist, toast } from '../../lib/data/store.svelte';
  import { bacaCadanganInternal, daftarCadanganInternal, pilihFile, simpanDanBagikan } from '../../lib/data/files';
  import { tglIndo } from '../../lib/engine/util';
  import { PERANGKAT } from '../../lib/data/desktop';
  import TopBar from '../components/TopBar.svelte';
  import { onMount } from 'svelte';
  import { konfirmasi } from '../lib/dialog.svelte';
  import Icon from '../components/Icon.svelte';

  let internal = $state<string[]>([]);
  let sibuk = $state(false);
  onMount(async () => (internal = await daftarCadanganInternal()));

  async function bagikan() {
    sibuk = true;
    try {
      if (!(await simpanDanBagikan(namaCadangan(), exportJSON(), 'application/json'))) return; // dibatalkan
      app.data.cadanganTerakhir = new Date().toISOString();
      persist();
    } catch (e) { toast('Gagal: ' + (e as Error).message); } finally { sibuk = false; }
  }
  async function pulihkanDari(text: string) {
    try {
      const d = parseBackup(text);
      const ringkas = `${d.profil.nama}: ${d.transaksi.length} transaksi, terakhir ${tglIndo([...d.transaksi].sort((a, b) => b.tanggal.localeCompare(a.tanggal))[0]?.tanggal ?? '')}`;
      if (!(await konfirmasi({ judul: 'Pulihkan data ini?', pesan: ringkas + '. Data di ' + PERANGKAT + ' sekarang akan diganti. Aplikasi membuat cadangan otomatis lebih dulu.', ok: 'Pulihkan', bahaya: true }))) return;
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
  <TopBar title="Cadangan" large />

  <div class="section">
    <div class="card center" style="padding:24px 16px">
      <Icon name="archive" size={40} stroke={1.5} class="accent" />
      <div class="t-head" style="margin-top:10px">{app.data.cadanganTerakhir ? 'Cadangan terakhir ' + tglIndo(app.data.cadanganTerakhir.slice(0, 10)) : 'Belum pernah membuat cadangan'}</div>
      <p class="t-foot muted" style="margin:6px auto 16px;max-width:420px;line-height:1.5">Semua data hanya tersimpan di {PERANGKAT} ini. Simpan satu file .bumdesa ke WhatsApp, email, Google Drive, atau flashdisk, minimal seminggu sekali.</p>
      <button class="btn block" onclick={bagikan} disabled={sibuk}><Icon name="share" size={20} />{sibuk ? 'Menyiapkan…' : PERANGKAT === 'HP' ? 'Buat & bagikan cadangan' : 'Buat & simpan cadangan'}</button>
    </div>
  </div>

  <div class="section">
    <div class="section-head">Pulihkan atau pindah {PERANGKAT}</div>
    <div class="group">
      <button class="row tap accent" onclick={dariFile}><Icon name="download" size={21} /><span class="main">Pilih file cadangan (.bumdesa)</span></button>
    </div>
    <div class="section-foot">Untuk pindah {PERANGKAT}: buat cadangan di {PERANGKAT} lama, kirim atau salin filenya, pasang aplikasi di {PERANGKAT} baru, lalu pulihkan di sini. Cara yang sama dipakai untuk memindahkan data antara HP dan komputer.</div>
  </div>

  {#if internal.length}
    <div class="section">
      <div class="section-head">Cadangan otomatis di {PERANGKAT} ini</div>
      <div class="group">
        {#each internal as n (n)}
          <div class="row"><Icon name="history" size={19} class="faint" /><span class="main t-sub ellipsis">{n.replace(/\.bumdesa$/, '')}</span><button class="link t-sub" onclick={async () => pulihkanDari(await bacaCadanganInternal(n))}>Pulihkan</button></div>
        {/each}
      </div>
      <div class="section-foot">Aplikasi menyimpan 4 cadangan otomatis terakhir. Cadangan ini ikut hilang bila aplikasi dihapus.</div>
    </div>
  {/if}
</div>
