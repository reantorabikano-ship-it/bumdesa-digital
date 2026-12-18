<script lang="ts">
  import { app } from '../../lib/data/store.svelte';
  import { tagihanTerbuka, kualitas, LABEL_KUALITAS } from '../../lib/engine/piutang';
  import { unitName } from '../../lib/engine/ledger';
  import { rupiah, today, tglIndo } from '../../lib/engine/util';
  import { catat } from '../nav.svelte';
  import TopBar from '../components/TopBar.svelte';
  import Icon from '../components/Icon.svelte';
  let jenis = $state<'piutang' | 'utang'>('piutang');
  const t0 = today();
  const list = $derived(tagihanTerbuka(app.data, jenis === 'piutang' ? '1.1.03.01' : '2.1.01.01', t0));
  const total = $derived(list.reduce((s, x) => s + x.sisa, 0));
  const lewat = $derived(list.filter((x) => x.jatuhTempo < t0).reduce((s, x) => s + x.sisa, 0));
  const warna = (q: string) => (q === 'macet' ? 'red' : q === 'lancar' ? 'green' : 'orange');
</script>

<div class="page">
  <TopBar title="Piutang & utang" large />
  <div class="seg" style="margin-bottom:16px">
    <button class:on={jenis === 'piutang'} onclick={() => (jenis = 'piutang')}>Piutang</button>
    <button class:on={jenis === 'utang'} onclick={() => (jenis = 'utang')}>Utang</button>
  </div>
  <div class="section">
    <div class="card">
      <div class="stat-label">{jenis === 'piutang' ? 'Belum dibayar pelanggan' : 'Belum dibayar BUM Desa'}</div>
      <div class="stat-value">{rupiah(total).replace('Rp', 'Rp ')}</div>
      {#if lewat}<div class="t-foot" style="margin-top:6px;color:var(--orange)">{rupiah(lewat).replace('Rp', 'Rp ')} sudah lewat jatuh tempo</div>{/if}
    </div>
  </div>
  <div class="section">
    {#if !list.length}
      <div class="group"><div class="empty"><Icon name="circle-check" size={36} /><div class="t-head">Tidak ada {jenis}</div><div class="t-foot">Semua tagihan sudah lunas.</div></div></div>
    {:else}
      <div class="group">
        {#each list as t (t.nomor + t.pihak + t.unitId)}
          {@const q = kualitas(app.data, t.jatuhTempo, t0)}
          <div class="row">
            <div class="main"><div class="title">{t.pihak}</div><div class="sub">Jatuh tempo {tglIndo(t.jatuhTempo)} · {t.nomor}{app.data.unit.length > 1 ? ' · ' + unitName(app.data, t.unitId) : ''}</div></div>
            <div style="text-align:right"><div class="num" style="font-weight:600">{rupiah(t.sisa).replace('Rp', 'Rp ')}</div>{#if jenis === 'piutang'}<span class="badge {warna(q)}" style="margin-top:3px">{LABEL_KUALITAS[q]}</span>{/if}</div>
          </div>
        {/each}
      </div>
    {/if}
    <div class="section-foot">{jenis === 'piutang' ? 'Pelunasan dicatat lewat Catat › Uang masuk › Terima pelunasan piutang.' : 'Pembayaran dicatat lewat Catat › Uang keluar › Bayar utang ke pemasok.'} Batas kualitas piutang diatur di Pengaturan.</div>
  </div>
  <button class="btn tinted block" onclick={() => catat(jenis === 'piutang' ? 'masuk' : 'keluar')}>{jenis === 'piutang' ? 'Catat pelunasan piutang' : 'Catat pembayaran utang'}</button>
</div>
