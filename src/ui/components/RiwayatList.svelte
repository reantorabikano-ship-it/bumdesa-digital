<script lang="ts">
  import { app } from '../../lib/data/store.svelte';
  import { isKas } from '../../lib/engine/coa';
  import { rupiah, tglIndo } from '../../lib/engine/util';
  import { push } from '../nav.svelte';

  let { limit = 0, scope = 'gabungan', cari = '', bulan = '', jenis = '' }: { limit?: number; scope?: string; cari?: string; bulan?: string; jenis?: string } = $props();

  const list = $derived.by(() => {
    const q = cari.trim().toLowerCase();
    let l = app.data.transaksi
      .filter((t) => (scope === 'gabungan' || t.unitId === scope) && (!bulan || t.tanggal.startsWith(bulan)) && (!jenis || t.jenis === jenis))
      .filter((t) => !q || t.keterangan.toLowerCase().includes(q) || t.nomor.toLowerCase().includes(q) || (t.pihak ?? '').toLowerCase().includes(q))
      .sort((a, b) => (a.tanggal === b.tanggal ? b.dibuat.localeCompare(a.dibuat) : b.tanggal.localeCompare(a.tanggal)));
    return limit ? l.slice(0, limit) : l;
  });
  const arus = (t: (typeof list)[number]) => t.lines.filter((l) => isKas(l.akun)).reduce((s, l) => s + l.debit - l.kredit, 0);
  const ikon: Record<string, string> = { masuk: '⬇️', keluar: '⬆️', pindah: '🔁', jual_tempo: '🧾', beli_tempo: '📋', jual_aset: '🏷️', saldo_awal: '📚', penyesuaian: '⚙️', bagi_hasil: '🏛️', penutup: '🔒', jurnal_umum: '📝' };
</script>

{#if !list.length}
  <p class="muted">Belum ada transaksi.</p>
{:else}
  <ul class="list">
    {#each list as t (t.id)}
      {@const a = arus(t)}
      <li onclick={() => push('tx', { id: t.id })} role="button" tabindex="0" onkeydown={(e) => e.key === 'Enter' && push('tx', { id: t.id })} style={t.batal ? 'opacity:.5' : ''}>
        <span style="font-size:1.3rem">{ikon[t.jenis] ?? '•'}</span>
        <div class="grow">
          <div class="title">{t.keterangan}</div>
          <div class="muted small">{tglIndo(t.tanggal)} · {t.nomor}{t.batal ? ' · DIBATALKAN' : ''}</div>
        </div>
        <div class="num" class:pos={a > 0} class:neg={a < 0}>{a ? rupiah(a) : rupiah(t.nominal)}</div>
      </li>
    {/each}
  </ul>
{/if}
