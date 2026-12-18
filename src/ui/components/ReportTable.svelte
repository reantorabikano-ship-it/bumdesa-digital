<script lang="ts">
  import type { Row } from '../../lib/engine/reports';
  import { rupiah } from '../../lib/engine/util';
  let { rows, banding = false, judulKolom = 'Jumlah (Rp)', judulBanding = '' }: { rows: Row[]; banding?: boolean; judulKolom?: string; judulBanding?: string } = $props();
</script>

<div class="scroll-x">
  <table class="rpt">
    <thead>
      <tr><th>Uraian</th><th class="num">{judulKolom}</th>{#if banding}<th class="num">{judulBanding}</th>{/if}</tr>
    </thead>
    <tbody>
      {#each rows as r, i (i)}
        <tr class:total={r.total} class:bold={r.bold}>
          <td style="padding-left:{8 + r.indent * 14}px">{r.label}</td>
          <td class="num">{r.nilai === undefined ? '' : rupiah(r.nilai, false)}</td>
          {#if banding}<td class="num">{r.banding === undefined ? '' : rupiah(r.banding, false)}</td>{/if}
        </tr>
      {/each}
    </tbody>
  </table>
</div>
