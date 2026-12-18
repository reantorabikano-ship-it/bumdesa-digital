<script lang="ts">
  import { app } from '../../lib/data/store.svelte';
  import { isKas } from '../../lib/engine/coa';
  import { unitName } from '../../lib/engine/ledger';
  import type { Transaksi } from '../../lib/engine/types';
  import { rupiah } from '../../lib/engine/util';
  import { push } from '../nav.svelte';
  import IconBox from './IconBox.svelte';
  let { t, tanggal = '' }: { t: Transaksi; tanggal?: string } = $props();

  const IKON_JENIS: Record<string, [string, 'green' | 'red' | 'blue' | 'indigo' | 'orange' | 'gray' | 'teal']> = {
    pindah: ['arrow-left-right', 'blue'], jual_tempo: ['file-text', 'teal'], beli_tempo: ['clipboard-list', 'orange'], jual_aset: ['tag', 'indigo'],
    saldo_awal: ['book-open', 'gray'], penyesuaian: ['calculator', 'gray'], bagi_hasil: ['hand-coins', 'indigo'], penutup: ['lock', 'gray'], jurnal_umum: ['pen-line', 'gray'],
  };
  const kat = $derived(app.data.kategori.find((k) => k.id === t.kategoriId));
  const arus = $derived(t.lines.filter((l) => isKas(l.akun)).reduce((s, l) => s + l.debit - l.kredit, 0));
  const ik = $derived(kat ? [kat.ikon, t.jenis === 'masuk' ? 'green' : 'red'] : IKON_JENIS[t.jenis] ?? ['circle-help', 'gray']);
  const multiUnit = $derived(app.data.unit.length > 1);
</script>

<button class="row tap" onclick={() => push('tx', { id: t.id })} style:opacity={t.batal ? 0.45 : 1}>
  <IconBox name={ik[0]} tone={ik[1] as never} />
  <div class="main">
    <div class="title">{t.keterangan}</div>
    <div class="sub">{t.batal ? 'Dibatalkan · ' : ''}{tanggal ? tanggal + ' · ' : ''}{t.nomor}{multiUnit ? ' · ' + unitName(app.data, t.unitId) : ''}</div>
  </div>
  <div class="num t-sub" style="font-weight:600" class:pos={arus > 0 && !t.batal}>{arus > 0 ? '+' : arus < 0 ? '−' : ''}{rupiah(Math.abs(arus || t.nominal)).replace('Rp', 'Rp ')}</div>
</button>
