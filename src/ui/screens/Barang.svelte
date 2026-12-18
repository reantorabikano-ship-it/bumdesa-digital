<script lang="ts">
  import { app, mutate, toast } from '../../lib/data/store.svelte';
  import { stokBarang, avgCost } from '../../lib/engine/posting';
  import { rupiah, uid } from '../../lib/engine/util';
  import TopBar from '../components/TopBar.svelte';
  import RpInput from '../components/RpInput.svelte';

  const units = $derived(app.data.unit.filter((u) => u.aktif && u.sifat === 'dagang'));
  let unitId = $state(app.data.unit.find((u) => u.aktif && u.sifat === 'dagang')?.id ?? '');
  const unit = $derived(app.data.unit.find((u) => u.id === unitId));
  const stok = $derived(stokBarang(app.data));
  const list = $derived(app.data.barang.filter((b) => b.unitId === unitId));
  const bolehStokAwal = $derived(!app.data.transaksi.some((t) => t.jenis !== 'saldo_awal' && t.unitId === unitId));
  let baru = $state({ nama: '', satuan: 'pcs', hargaJual: 0, qtyAwal: 0, hargaPokokAwal: 0 });

  function tambah() {
    if (!baru.nama.trim()) return toast('Isi nama barang');
    mutate((d) => { d.barang.push({ id: uid(), unitId, aktif: true, ...$state.snapshot(baru), nama: baru.nama.trim(), qtyAwal: bolehStokAwal ? baru.qtyAwal : 0 }); }, ['Tambah barang', baru.nama]);
    baru = { nama: '', satuan: 'pcs', hargaJual: 0, qtyAwal: 0, hargaPokokAwal: 0 };
  }
  function setMode(m: 'opname' | 'barang') {
    mutate((d) => { const u = d.unit.find((x) => x.id === unitId); if (u) u.modeStok = m; }, ['Ubah mode stok', unit?.nama + ' → ' + m]);
    toast(m === 'barang' ? 'Mode stok per barang aktif. Lakukan stok opname sebagai titik awal.' : 'Mode stok opname aktif.');
  }
</script>

<div class="page">
  <TopBar title="Stok & daftar barang" />
  {#if !units.length}<div class="notice">Belum ada unit dagang.</div>{:else}
    <select bind:value={unitId}>{#each units as u (u.id)}<option value={u.id}>{u.nama}</option>{/each}</select>
    <div class="card" style="margin-top:12px">
      <h3>Cara mencatat stok</h3>
      <div class="seg">
        <button class:on={unit?.modeStok === 'opname'} onclick={() => setMode('opname')}>Stok opname (bawaan)</button>
        <button class:on={unit?.modeStok === 'barang'} onclick={() => setMode('barang')}>Stok per barang</button>
      </div>
      <p class="muted small">{unit?.modeStok === 'barang' ? 'Pilih barang saat membeli & menjual. HPP dihitung rata-rata setiap penjualan.' : 'Cukup isi nilai stok tersisa saat tutup bulan. HPP dihitung otomatis.'}</p>
    </div>
    {#if unit?.modeStok === 'barang'}
      <div class="card">
        <h3>Daftar barang</h3>
        <div class="scroll-x"><table class="rpt">
          <thead><tr><th>Barang</th><th class="num">Stok</th><th class="num">Harga pokok</th><th class="num">Harga jual</th><th></th></tr></thead>
          <tbody>
            {#each list as b (b.id)}
              {@const s = stok.get(b.id)}
              <tr style={b.aktif ? '' : 'opacity:.5'}><td>{b.nama}</td><td class="num">{s?.qty ?? 0} {b.satuan}</td><td class="num">{rupiah(avgCost(s), false)}</td><td class="num">{rupiah(b.hargaJual, false)}</td>
                <td><button class="ghost" onclick={() => mutate((d) => { const x = d.barang.find((y) => y.id === b.id); if (x) x.aktif = !x.aktif; })}>{b.aktif ? 'Arsip' : 'Aktif'}</button></td></tr>
            {/each}
          </tbody>
        </table></div>
      </div>
      <div class="card">
        <h3>Tambah barang</h3>
        <div class="grid-auto">
          <label class="field"><span>Nama barang</span><input bind:value={baru.nama} /></label>
          <label class="field"><span>Satuan</span><input bind:value={baru.satuan} /></label>
          <label class="field"><span>Harga jual</span><RpInput bind:value={baru.hargaJual} /></label>
          {#if bolehStokAwal}
            <label class="field"><span>Stok awal</span><input type="number" min="0" step="any" bind:value={baru.qtyAwal} /></label>
            <label class="field"><span>Harga pokok (beli) stok awal</span><RpInput bind:value={baru.hargaPokokAwal} /></label>
          {/if}
        </div>
        {#if bolehStokAwal}<p class="muted small">Pastikan total stok awal sama dengan nilai persediaan di Saldo Awal.</p>{/if}
        <button class="block" onclick={tambah}>+ Tambah barang</button>
      </div>
    {/if}
  {/if}
</div>
