<script lang="ts">
  import { app, mutate } from '../../lib/data/store.svelte';
  import { AKUN_ASET, akumulasiSampai, susutPerBulan } from '../../lib/engine/aset';
  import { unitName } from '../../lib/engine/ledger';
  import { rupiah, tglIndo, today, ym } from '../../lib/engine/util';
  import TopBar from '../components/TopBar.svelte';
  import { go } from '../nav.svelte';
  const bulan = ym(today());
  const list = $derived(app.data.aset.map((a) => ({ a, akum: akumulasiSampai(a, bulan, app.data.mulaiPembukuan) })));
</script>

<div class="page">
  <TopBar title="Daftar aset tetap" />
  <p class="muted">Aset baru dicatat lewat Catat → Uang Keluar → "Beli aset", atau Pembelian tempo. Penyusutan dihitung otomatis saat tutup bulan (garis lurus, tanpa nilai residu).</p>
  {#if !list.length}<div class="card"><p class="muted">Belum ada aset.</p><button onclick={() => go('catat')}>Catat pembelian aset</button></div>{/if}
  {#each list as { a, akum } (a.id)}
    <div class="card">
      <div style="display:flex;gap:8px"><b style="flex:1">{a.nama}</b>{#if a.tanggalLepas}<span class="chip red">dilepas {tglIndo(a.tanggalLepas)}</span>{/if}</div>
      <div class="muted small">{AKUN_ASET[a.jenis].label} · {unitName(app.data, a.unitId)} · diperoleh {tglIndo(a.tanggalPerolehan)}</div>
      <div class="grid-2 small" style="margin-top:8px">
        <div>Harga perolehan</div><div class="num">{rupiah(a.harga)}</div>
        <div>Penyusutan per bulan</div><div class="num">{rupiah(susutPerBulan(a))}</div>
        <div>Akumulasi (perkiraan s.d. bulan ini)</div><div class="num">{rupiah(akum)}</div>
        <div><b>Nilai buku</b></div><div class="num"><b>{rupiah(a.harga - akum)}</b></div>
      </div>
      {#if a.jenis !== 'tanah'}
        <label class="field" style="margin-top:8px"><span>Masa manfaat (bulan) — sesuai SK Direktur</span>
          <input type="number" min="1" value={a.masaManfaatBulan} onchange={(e) => mutate((d) => { const x = d.aset.find((y) => y.id === a.id); if (x) x.masaManfaatBulan = Number((e.target as HTMLInputElement).value) || x.masaManfaatBulan; }, ['Ubah masa manfaat', a.nama])} />
        </label>
      {/if}
    </div>
  {/each}
</div>
