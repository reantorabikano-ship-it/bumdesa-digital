<script lang="ts">
  import { app, mutate } from '../../lib/data/store.svelte';
  import { AKUN_ASET, akumulasiSampai, susutPerBulan } from '../../lib/engine/aset';
  import { unitName } from '../../lib/engine/ledger';
  import { rupiah, tglIndo, today, ym } from '../../lib/engine/util';
  import TopBar from '../components/TopBar.svelte';
  import Icon from '../components/Icon.svelte';
  import { catat } from '../nav.svelte';
  const bulan = ym(today());
  const list = $derived(app.data.aset.map((a) => ({ a, akum: akumulasiSampai(a, bulan, app.data.mulaiPembukuan) })));
  const nilai = $derived(list.filter((x) => !x.a.tanggalLepas).reduce((s, x) => s + x.a.harga - x.akum, 0));
  const rp = (n: number) => rupiah(n).replace('Rp', 'Rp ');
</script>

<div class="page">
  <TopBar title="Aset tetap" large />
  {#if !list.length}
    <div class="group"><div class="empty"><Icon name="building-2" size={36} /><div class="t-head">Belum ada aset</div><div class="t-foot">Aset dicatat saat membeli lewat Catat › Uang keluar › Beli aset, atau lewat Saldo awal.</div></div></div>
    <button class="btn tinted block mt-s" onclick={() => catat('keluar')}>Catat pembelian aset</button>
  {:else}
    <div class="section"><div class="card"><div class="stat-label">Nilai buku seluruh aset</div><div class="stat-value">{rp(nilai)}</div></div></div>
    {#each list as { a, akum } (a.id)}
      <div class="section">
        <div class="section-head"><span>{AKUN_ASET[a.jenis].label}</span>{#if a.tanggalLepas}<span class="spacer"></span><span class="badge red" style="text-transform:none">Dilepas {tglIndo(a.tanggalLepas)}</span>{/if}</div>
        <div class="group">
          <div class="row"><div class="main"><div class="title" style="font-weight:600">{a.nama}</div><div class="sub">Diperoleh {tglIndo(a.tanggalPerolehan)}{app.data.unit.length > 1 ? ' · ' + unitName(app.data, a.unitId) : ''}</div></div></div>
          <div class="row"><span class="main">Harga perolehan</span><span class="val num">{rp(a.harga)}</span></div>
          {#if a.jenis !== 'tanah'}
            <div class="row"><span class="main">Penyusutan per bulan</span><span class="val num">{rp(susutPerBulan(a))}</span></div>
            <div class="row"><span class="main">Akumulasi sampai bulan ini</span><span class="val num">{rp(akum)}</span></div>
          {/if}
          <div class="row"><span class="main" style="font-weight:600">Nilai buku</span><span class="num" style="font-weight:600">{rp(a.harga - akum)}</span></div>
          {#if a.jenis !== 'tanah'}
            <div class="row field"><label for="mm-{a.id}">Masa manfaat</label><input id="mm-{a.id}" type="number" min="1" inputmode="numeric" value={a.masaManfaatBulan} onchange={(e) => mutate((d) => { const x = d.aset.find((y) => y.id === a.id); if (x) x.masaManfaatBulan = Number((e.target as HTMLInputElement).value) || x.masaManfaatBulan; }, ['Ubah masa manfaat', a.nama])} /><span class="muted">bulan</span></div>
          {/if}
        </div>
      </div>
    {/each}
    <div class="section-foot" style="margin-top:-16px">Penyusutan garis lurus tanpa nilai residu, dicatat otomatis setiap tutup bulan. Untuk menjual atau menghapus aset, pakai Catat › Lainnya › Jual atau hapus aset.</div>
  {/if}
</div>
