<script lang="ts">
  import { app, mutate, toast } from '../../lib/data/store.svelte';
  import { simpanAturan } from '../../lib/engine/setup';
  import type { AturanADART, PosPembagian, TujuanPos } from '../../lib/engine/types';
  import { uid } from '../../lib/engine/util';

  let { onsaved }: { onsaved?: () => void } = $props();

  const terakhir = app.data.aturan.at(-1);
  let a = $state<AturanADART>(
    terakhir
      ? JSON.parse(JSON.stringify(terakhir))
      : { id: uid(), berlakuMulai: app.data.mulaiPembukuan, nomorDokumen: '', frekuensi: 'tahunan', tutupRugiDulu: true, pos: [
          { id: uid(), nama: 'Bagi hasil untuk Desa (PADes)', persen: 0, tujuan: 'desa' },
          { id: uid(), nama: 'Bagi hasil untuk Masyarakat', persen: 0, tujuan: 'masyarakat' },
          { id: uid(), nama: 'Laba ditahan / cadangan', persen: 0, tujuan: 'dicadangkan' },
        ] },
  );
  let versiBaru = $state(false);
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

<p class="muted">Isi sesuai AD/ART BUM Desa Anda. Setiap BUM Desa boleh berbeda. Total semua pos harus 100%.</p>
{#if app.data.aturan.length}
  <label class="field"><input type="checkbox" bind:checked={versiBaru} /> AD/ART diubah — simpan sebagai versi baru (aturan lama tetap dipakai untuk periode sebelumnya)</label>
{/if}
<div class="grid-auto">
  <label class="field"><span>Nomor / tanggal AD/ART</span><input bind:value={a.nomorDokumen} placeholder="Contoh: AD/ART No. 01/2025" /></label>
  <label class="field"><span>Berlaku mulai</span><input type="date" bind:value={a.berlakuMulai} /></label>
  <label class="field"><span>Pembagian dilakukan</span>
    <select bind:value={a.frekuensi}><option value="tahunan">Setiap tahun (saat tutup buku)</option><option value="semester">Setiap semester</option><option value="bulanan">Setiap bulan</option></select>
  </label>
  <label class="field"><span>&nbsp;</span><input type="checkbox" bind:checked={a.tutupRugiDulu} /> Tutup rugi tahun lalu dulu sebelum dibagi</label>
</div>

{#each a.pos as p, i (p.id)}
  <div class="card">
    <div class="grid-auto">
      <label class="field"><span>Nama pos</span><input bind:value={p.nama} placeholder="Contoh: Dana sosial" /></label>
      <label class="field"><span>Tujuan</span>
        <select bind:value={p.tujuan}>{#each TUJUAN as t (t.v)}<option value={t.v}>{t.l}</option>{/each}</select>
      </label>
      <label class="field"><span>Persentase (%)</span><input type="number" min="0" max="100" step="0.01" bind:value={p.persen} /></label>
      <div class="actions"><button class="ghost" onclick={() => a.pos.splice(i, 1)}>Hapus pos</button></div>
    </div>
  </div>
{/each}
<button class="sec block" onclick={tambahPos}>+ Tambah pos pembagian</button>
<div class="notice" class:ok={Math.abs(total - 100) < 0.001} style="margin-top:12px">Total: <b>{total}%</b> {Math.abs(total - 100) < 0.001 ? '✓' : '(harus 100%)'}</div>
<button class="block" onclick={simpan} disabled={Math.abs(total - 100) > 0.001}>Simpan Aturan AD/ART</button>
