<script lang="ts">
  import DateInput from '../components/DateInput.svelte';
  import { app } from '../../lib/data/store.svelte';
  import { namaBulan, tglIndo } from '../../lib/engine/util';
  import { push } from '../nav.svelte';
  import { lp, LAP_RESMI, LAP_DETAIL, periode, pdfPaket, excelPaket, csvJurnal } from '../lib/laporan.svelte';
  import Icon from '../components/Icon.svelte';
  import IconBox from '../components/IconBox.svelte';
  import Select from '../components/Select.svelte';

  const d = $derived(app.data);
  const p = $derived.by(() => { void lp.preset; void lp.bulan; void lp.tahun; void lp.semester; void lp.dari; void lp.sampai; void lp.scope; return periode(); });
  const tahunOpts = $derived.by(() => {
    const a = Number(d.mulaiPembukuan.slice(0, 4));
    const b = Math.max(a, new Date().getFullYear());
    return Array.from({ length: b - a + 1 }, (_, i) => ({ v: b - i, l: String(b - i) }));
  });
  const scopeOpts = $derived([{ v: 'gabungan', l: 'Gabungan semua unit' }, ...d.unit.map((u) => ({ v: u.id, l: u.nama }))]);
  let sibuk = $state('');
  async function jalankan(k: string, f: () => Promise<void>) { sibuk = k; try { await f(); } finally { sibuk = ''; } }
  const ringkas = $derived(lp.preset === 'bulan' ? `${namaBulan(Number(lp.bulan.slice(5)))} ${lp.bulan.slice(0, 4)}` : `${tglIndo(p.from)} – ${tglIndo(p.to)}`);
</script>

<div class="page">
  <div class="page-head"><h1 class="t-large">Laporan</h1></div>

  <div class="section">
    <div class="seg" style="margin-bottom:12px">
      <button class:on={lp.preset === 'bulan'} onclick={() => (lp.preset = 'bulan')}>Bulan</button>
      <button class:on={lp.preset === 'semester'} onclick={() => (lp.preset = 'semester')}>Semester</button>
      <button class:on={lp.preset === 'tahun'} onclick={() => (lp.preset = 'tahun')}>Tahun</button>
      <button class:on={lp.preset === 'bebas'} onclick={() => (lp.preset = 'bebas')}>Rentang</button>
    </div>
    <div class="group">
      {#if lp.preset === 'bulan'}<div class="row field"><label for="lp-b">Bulan</label><DateInput id="lp-b" mode="month" bind:value={lp.bulan} /></div>{/if}
      {#if lp.preset === 'semester' || lp.preset === 'tahun'}<div class="row field"><label for="lp-t">Tahun</label><Select id="lp-t" bind:value={lp.tahun} options={tahunOpts} /></div>{/if}
      {#if lp.preset === 'semester'}<div class="row field"><label for="lp-s">Semester</label><Select id="lp-s" bind:value={lp.semester} options={[{ v: 1, l: 'I (Januari–Juni)' }, { v: 2, l: 'II (Juli–Desember)' }]} /></div>{/if}
      {#if lp.preset === 'bebas'}
        <div class="row field"><label for="lp-d">Dari</label><DateInput id="lp-d" bind:value={lp.dari} /></div>
        <div class="row field"><label for="lp-k">Sampai</label><DateInput id="lp-k" bind:value={lp.sampai} /></div>
      {/if}
      {#if d.unit.length > 1}<div class="row field"><label for="lp-u">Cakupan</label><Select id="lp-u" bind:value={lp.scope} options={scopeOpts} /></div>{/if}
    </div>
    <div class="section-foot">{ringkas}</div>
  </div>

  <div class="section">
    <div class="section-head">Laporan keuangan resmi</div>
    <div class="group ic">
      {#each LAP_RESMI as l (l.id)}
        <button class="row tap" onclick={() => push('lap', { id: l.id })}>
          <IconBox name={l.ikon} tone={l.tone} />
          <div class="main"><div class="title">{l.nama}</div><div class="sub">{l.ket}</div></div>
          <Icon name="chevron-right" size={18} class="chev" />
        </button>
      {/each}
    </div>
    <div class="section-foot">Format mengikuti Kepmendesa PDTT Nomor 136 Tahun 2022.</div>
  </div>

  <div class="section">
    <div class="section-head">Unduh & bagikan</div>
    <div class="group">
      <div class="row field"><span class="lbl">Ukuran kertas</span><div class="seg" style="flex:1;max-width:220px;margin-left:auto"><button class:on={lp.ukuran === 'A4'} onclick={() => (lp.ukuran = 'A4')}>A4</button><button class:on={lp.ukuran === 'FOLIO'} onclick={() => (lp.ukuran = 'FOLIO')}>F4 / Folio</button></div></div>
      <button class="row tap accent" disabled={!!sibuk} onclick={() => jalankan('pdf', pdfPaket)}><Icon name="file-down" size={21} /><span class="main">{sibuk === 'pdf' ? 'Menyiapkan PDF…' : 'PDF lima laporan resmi'}</span></button>
      <button class="row tap accent" disabled={!!sibuk} onclick={() => jalankan('xls', excelPaket)}><Icon name="file-spreadsheet" size={21} /><span class="main">{sibuk === 'xls' ? 'Menyiapkan Excel…' : 'Excel (laporan, neraca saldo, jurnal)'}</span></button>
      <button class="row tap accent" disabled={!!sibuk} onclick={() => jalankan('csv', csvJurnal)}><Icon name="table" size={21} /><span class="main">CSV jurnal</span></button>
    </div>
  </div>

  <div class="section">
    <div class="section-head">Detail untuk akuntan & pemeriksa</div>
    <div class="group ic">
      {#each LAP_DETAIL as l (l.id)}
        <button class="row tap" onclick={() => push('lap', { id: l.id })}>
          <IconBox name={l.ikon} tone="gray" />
          <span class="main title">{l.nama}</span>
          <Icon name="chevron-right" size={18} class="chev" />
        </button>
      {/each}
    </div>
  </div>
</div>
