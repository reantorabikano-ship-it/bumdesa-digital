<script lang="ts">
  import { app } from '../../lib/data/store.svelte';
  import { tagihanTerbuka, kualitas, LABEL_KUALITAS } from '../../lib/engine/piutang';
  import { unitName } from '../../lib/engine/ledger';
  import { rupiah, today, tglIndo } from '../../lib/engine/util';
  import TopBar from '../components/TopBar.svelte';
  let jenis = $state<'piutang' | 'utang'>('piutang');
  const list = $derived(tagihanTerbuka(app.data, jenis === 'piutang' ? '1.1.03.01' : '2.1.01.01', today()));
  const total = $derived(list.reduce((s, x) => s + x.sisa, 0));
</script>

<div class="page">
  <TopBar title="Piutang & utang" />
  <div class="seg"><button class:on={jenis === 'piutang'} onclick={() => (jenis = 'piutang')}>Piutang</button><button class:on={jenis === 'utang'} onclick={() => (jenis = 'utang')}>Utang</button></div>
  <div class="card hero"><div class="muted">Total {jenis}</div><div style="font-size:1.7rem;font-weight:800">{rupiah(total)}</div></div>
  <div class="card">
    {#if !list.length}<p class="muted">Tidak ada {jenis} terbuka.</p>{/if}
    <ul class="list">
      {#each list as t (t.nomor + t.pihak + t.unitId)}
        {@const q = kualitas(app.data, t.jatuhTempo, today())}
        <li>
          <div class="grow"><div class="title">{t.pihak}</div><div class="muted small">{t.nomor} · {unitName(app.data, t.unitId)} · jatuh tempo {tglIndo(t.jatuhTempo)}</div></div>
          <div style="text-align:right"><div class="num">{rupiah(t.sisa)}</div>{#if jenis === 'piutang'}<span class="chip" class:yellow={q === 'kurang_lancar' || q === 'diragukan'} class:red={q === 'macet'}>{LABEL_KUALITAS[q]}</span>{/if}</div>
        </li>
      {/each}
    </ul>
  </div>
  <p class="muted small">Kualitas piutang: lancar ≤ {app.data.tarifPiutang.lancarHari} hari lewat jatuh tempo, kurang lancar ≤ {app.data.tarifPiutang.kurangLancarHari}, diragukan ≤ {app.data.tarifPiutang.diragukanHari}, selebihnya macet. Ubah di Pengaturan.</p>
</div>
