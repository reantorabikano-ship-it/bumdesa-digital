<script lang="ts">
  import { app } from '../../lib/data/store.svelte';
  import { tglIndo, today } from '../../lib/engine/util';
  import Icon from './Icon.svelte';
  import TxRow from './TxRow.svelte';

  let { limit = 0, scope = 'gabungan', cari = '', bulan = '', jenis = '' }: { limit?: number; scope?: string; cari?: string; bulan?: string; jenis?: string } = $props();

  const list = $derived.by(() => {
    const q = cari.trim().toLowerCase();
    const l = app.data.transaksi
      .filter((t) => (scope === 'gabungan' || t.unitId === scope) && (!bulan || t.tanggal.startsWith(bulan)) && (!jenis || t.jenis === jenis))
      .filter((t) => !q || t.keterangan.toLowerCase().includes(q) || t.nomor.toLowerCase().includes(q) || (t.pihak ?? '').toLowerCase().includes(q))
      .sort((a, b) => (a.tanggal === b.tanggal ? b.dibuat.localeCompare(a.dibuat) : b.tanggal.localeCompare(a.tanggal)));
    return limit ? l.slice(0, limit) : l;
  });
  const hari = (iso: string) => {
    const t = today();
    if (iso === t) return 'Hari ini';
    const k = new Date(Date.parse(t) - 86400000).toISOString().slice(0, 10);
    if (iso === k) return 'Kemarin';
    const nm = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'][new Date(iso + 'T00:00:00').getDay()];
    return `${nm}, ${tglIndo(iso)}`;
  };
  const grup = $derived.by(() => {
    const out: { tgl: string; items: typeof list }[] = [];
    for (const t of list) {
      const last = out.at(-1);
      if (last && last.tgl === t.tanggal) last.items.push(t);
      else out.push({ tgl: t.tanggal, items: [t] });
    }
    return out;
  });
</script>

{#if !list.length}
  <div class="group"><div class="empty"><Icon name="receipt" size={36} /><div class="t-head">Belum ada transaksi</div><div class="t-foot">{cari || bulan || jenis ? 'Tidak ada yang cocok dengan pencarian.' : 'Transaksi yang dicatat akan muncul di sini.'}</div></div></div>
{:else if limit}
  <div class="group ic">{#each list as t (t.id)}<TxRow {t} tanggal={hari(t.tanggal)} />{/each}</div>
{:else}
  {#each grup as g (g.tgl)}
    <div class="section">
      <div class="section-head">{hari(g.tgl)}</div>
      <div class="group ic">{#each g.items as t (t.id)}<TxRow {t} />{/each}</div>
    </div>
  {/each}
{/if}
