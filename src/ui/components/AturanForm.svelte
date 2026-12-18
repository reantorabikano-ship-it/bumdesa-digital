<script lang="ts">
  import DateInput from './DateInput.svelte';
  import { app, mutate, toast } from '../../lib/data/store.svelte';
  import { simpanAturan } from '../../lib/engine/setup';
  import type { AturanADART, PosPembagian, TujuanPos } from '../../lib/engine/types';
  import { uid } from '../../lib/engine/util';
  import Icon from './Icon.svelte';
  import Select from './Select.svelte';
  import Switch from './Switch.svelte';

  let { onsaved, edit = undefined, baru = false }: { onsaved?: () => void; edit?: AturanADART; baru?: boolean } = $props();

  const terakhir = edit ?? app.data.aturan.at(-1);
  let a = $state<AturanADART>(
    terakhir
      ? JSON.parse(JSON.stringify(terakhir))
      : { id: uid(), berlakuMulai: app.data.mulaiPembukuan, nomorDokumen: '', frekuensi: 'tahunan', tutupRugiDulu: true, pos: [
          { id: uid(), nama: 'Bagi hasil untuk Desa (PADes)', persen: 0, tujuan: 'desa' },
          { id: uid(), nama: 'Bagi hasil untuk Masyarakat', persen: 0, tujuan: 'masyarakat' },
          { id: uid(), nama: 'Laba ditahan / cadangan', persen: 0, tujuan: 'dicadangkan' },
        ] },
  );
  let versiBaru = $state(baru);
  const total = $derived(a.pos.reduce((s, p) => s + Number(p.persen || 0), 0));

  const TUJUAN: { v: TujuanPos; l: string }[] = [
    { v: 'desa', l: 'Bagi hasil Desa' },
    { v: 'masyarakat', l: 'Bagi hasil Masyarakat' },
    { v: 'dicadangkan', l: 'Laba dicadangkan' },
    { v: 'tidak_dicadangkan', l: 'Laba tidak dicadangkan' },
    { v: 'lain', l: 'Pos lain (nama bebas)' },
  ];

  function tambahPos() {
    a.pos.push({ id: uid(), nama: '', persen: 0, tujuan: 'lain' } as PosPembagian);
  }
  function simpan() {
    try {
      const data = $state.snapshot(a) as AturanADART;
      if (versiBaru) data.id = uid();
      mutate((d) => { simpanAturan(d, data); }, ['Simpan Aturan AD/ART', `${data.nomorDokumen} berlaku ${data.berlakuMulai}`]);
      toast('Aturan AD/ART disimpan');
      onsaved?.();
    } catch (e) {
      toast((e as Error).message);
    }
  }
</script>

{#if app.data.aturan.length && !edit && !baru}
  <div class="section">
    <div class="group">
      <div class="row"><div class="main"><div class="title wrap">Simpan sebagai versi baru</div><div class="sub wrap">Pilih bila AD/ART berubah. Aturan lama tetap dipakai untuk periode sebelumnya.</div></div><Switch bind:checked={versiBaru} label="Versi baru" /></div>
    </div>
  </div>
{/if}

<div class="section">
  <div class="section-head">Dokumen</div>
  <div class="group">
    <div class="row field"><label for="a-no">Nomor AD/ART</label><input id="a-no" bind:value={a.nomorDokumen} placeholder="AD/ART No. 01/2025" /></div>
    <div class="row field"><label for="a-mulai">Berlaku mulai</label><DateInput id="a-mulai" bind:value={a.berlakuMulai} /></div>
    <div class="row field"><label for="a-frek">Laba dibagi</label><Select id="a-frek" bind:value={a.frekuensi} options={[{ v: 'tahunan', l: 'Setiap tahun' }, { v: 'semester', l: 'Setiap semester' }, { v: 'bulanan', l: 'Setiap bulan' }]} /></div>
    <div class="row"><div class="main"><div class="title wrap">Tutup rugi tahun lalu dulu</div><div class="sub wrap">Laba dipakai menutup rugi sebelumnya sebelum dibagi.</div></div><Switch bind:checked={a.tutupRugiDulu} label="Tutup rugi dulu" /></div>
  </div>
</div>

<div class="section">
  <div class="section-head"><span>Pembagian laba</span><span class="spacer"></span><span class="num" class:pos={Math.abs(total - 100) < 0.001} class:neg={Math.abs(total - 100) >= 0.001} style="text-transform:none">Total {total}%</span></div>
  {#each a.pos as p, i (p.id)}
    <div class="group" style="margin-bottom:10px">
      <div class="row field"><label for="p-nama-{i}">Nama pos</label><input id="p-nama-{i}" bind:value={p.nama} placeholder="Dana sosial" /></div>
      <div class="row field"><label for="p-tj-{i}">Masuk ke</label><Select id="p-tj-{i}" bind:value={p.tujuan} options={TUJUAN.map((t) => ({ v: t.v, l: t.l }))} /></div>
      <div class="row field"><label for="p-ps-{i}">Persentase</label><input id="p-ps-{i}" type="number" min="0" max="100" step="0.01" inputmode="decimal" bind:value={p.persen} /><span class="muted">%</span></div>
      <button class="row tap danger center-text" onclick={() => a.pos.splice(i, 1)}>Hapus pos ini</button>
    </div>
  {/each}
  <button class="btn tinted block" onclick={tambahPos}><Icon name="plus" size={20} />Tambah pos pembagian</button>
  <div class="section-foot">Isi sesuai AD/ART BUM Desa Anda. Setiap BUM Desa boleh berbeda, asalkan totalnya 100%.</div>
</div>

<button class="btn block" onclick={simpan} disabled={Math.abs(total - 100) > 0.001}>{Math.abs(total - 100) > 0.001 ? `Total harus 100% (sekarang ${total}%)` : 'Simpan Aturan AD/ART'}</button>
