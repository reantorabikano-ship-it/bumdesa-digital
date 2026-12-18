<script lang="ts">
  import { app, mutate, toast } from '../../lib/data/store.svelte';
  import { alasanTidakBisaHapusAturan, hapusAturan } from '../../lib/engine/setup';
  import type { AturanADART } from '../../lib/engine/types';
  import { tglIndo } from '../../lib/engine/util';
  import { beritahu, konfirmasi } from '../lib/dialog.svelte';
  import TopBar from '../components/TopBar.svelte';
  import AturanForm from '../components/AturanForm.svelte';
  import Icon from '../components/Icon.svelte';

  let mode = $state<'daftar' | 'baru' | AturanADART>(app.data.aturan.length ? 'daftar' : 'baru');
  const FREK: Record<string, string> = { tahunan: 'tahunan', semester: 'per semester', bulanan: 'bulanan' };
  const urut = $derived([...app.data.aturan].sort((a, b) => b.berlakuMulai.localeCompare(a.berlakuMulai)));

  async function hapus(a: AturanADART) {
    const alasan = alasanTidakBisaHapusAturan(app.data, a.id);
    if (alasan) return beritahu('Tidak bisa dihapus', alasan);
    if (!(await konfirmasi({ judul: 'Hapus versi aturan ini?', pesan: `${a.nomorDokumen || 'Tanpa nomor'}, berlaku mulai ${tglIndo(a.berlakuMulai)}.`, ok: 'Hapus', bahaya: true }))) return;
    mutate((d) => hapusAturan(d, a.id), ['Hapus Aturan AD/ART', a.nomorDokumen]);
    toast('Aturan dihapus');
    if (!app.data.aturan.length) mode = 'baru';
  }
</script>

<div class="page">
  {#if mode === 'daftar'}
    <TopBar title="Aturan AD/ART" large />
    <div class="section">
      <div class="section-head">Versi tersimpan</div>
      {#each urut as a, i (a.id)}
        <div class="group" style="margin-bottom:12px">
          <div class="row">
            <div class="main">
              <div class="title">{a.nomorDokumen || 'Tanpa nomor dokumen'}{#if i === 0}<span class="badge green" style="margin-left:8px">Berlaku</span>{/if}</div>
              <div class="sub">Mulai {tglIndo(a.berlakuMulai)} · dibagi {FREK[a.frekuensi]}</div>
            </div>
          </div>
          {#each a.pos as p (p.id)}<div class="row"><span class="main t-sub">{p.nama}</span><span class="val num">{p.persen}%</span></div>{/each}
          <div class="row" style="gap:0;padding:0">
            <button class="row tap accent center-text" style="flex:1" onclick={() => (mode = a)}><Icon name="pencil" size={18} />Ubah</button>
            <button class="row tap danger center-text" style="flex:1;border-left:0.5px solid var(--sep)" onclick={() => hapus(a)}><Icon name="trash-2" size={18} />Hapus</button>
          </div>
        </div>
      {/each}
    </div>
    <button class="btn tinted block" onclick={() => (mode = 'baru')}><Icon name="plus" size={20} />Tambah versi baru</button>
  {:else}
    <TopBar title={mode === 'baru' ? 'Aturan AD/ART' : 'Ubah aturan'} onback={app.data.aturan.length ? () => (mode = 'daftar') : undefined} />
    {#key mode}
      <AturanForm edit={mode === 'baru' ? undefined : mode} baru={mode === 'baru' && app.data.aturan.length > 0} onsaved={() => (mode = 'daftar')} />
    {/key}
  {/if}
</div>
