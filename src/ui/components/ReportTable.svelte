<script lang="ts">
  import type { Row } from '../../lib/engine/reports';
  import { rupiah } from '../../lib/engine/util';
  let { rows, banding = false, judulKolom = 'Jumlah (Rp)', judulBanding = '' }: { rows: Row[]; banding?: boolean; judulKolom?: string; judulBanding?: string } = $props();
  const isGrp = (r: Row) => r.bold && r.nilai === undefined && r.indent === 0;
</script>

<div class="scroll-x">
  <table class="rpt">
    <thead>
      <tr><th>Uraian</th><th class="num">{judulKolom}</th>{#if banding}<th class="num">{judulBanding}</th>{/if}</tr>
    </thead>
    <tbody>
      {#each rows as r, i (i)}
        <tr class:total={r.total} class:bold={r.bold && !isGrp(r)} class:grp={isGrp(r)} class:grand={r.total && r.indent === 0 && /^(TOTAL|LABA|JUMLAH|KENAIKAN|SALDO)/i.test(r.label)}>
          <td style="padding-left:{10 + r.indent * 14}px">{r.label}</td>
          <td class="num" class:neg={(r.nilai ?? 0) < 0}>{r.nilai === undefined ? '' : rupiah(r.nilai, false)}</td>
          {#if banding}<td class="num faint">{r.banding === undefined ? '' : rupiah(r.banding, false)}</td>{/if}
        </tr>
      {/each}
    </tbody>
  </table>
</div>
