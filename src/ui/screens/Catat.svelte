<script lang="ts">
  import { app } from '../../lib/data/store.svelte';
  import { PUSAT, type JenisTransaksi, type Kategori } from '../../lib/engine/types';
  import TxForm from '../components/TxForm.svelte';

  let arah = $state<'masuk' | 'keluar' | 'lainnya' | null>(null);
  let pilih = $state<{ jenis: JenisTransaksi; kat?: Kategori } | null>(null);
  let key = $state(0);

  const unitId = localStorage.getItem('bd:unit') ?? PUSAT;
  const sifat = app.data.unit.find((u) => u.id === unitId)?.sifat;
  const adaDagang = app.data.unit.some((u) => u.aktif && (u.sifat === 'dagang' || u.sifat === 'produksi'));

  const kategori = $derived(
    app.data.kategori.filter((k) => k.aktif && k.arah === arah && (!k.untukSifat || (adaDagang && k.untukSifat.some((s) => s === 'dagang' || s === 'produksi')))),
  );
  const lainnya: { jenis: JenisTransaksi; nama: string; ikon: string; ket: string }[] = [
    { jenis: 'pindah', nama: 'Pindah kas', ikon: '🔁', ket: 'Tunai ↔ bank, setor ke Kantor Pusat' },
    { jenis: 'jual_tempo', nama: 'Penjualan tempo', ikon: '🧾', ket: 'Pembeli bayar belakangan (piutang)' },
    { jenis: 'beli_tempo', nama: 'Pembelian tempo', ikon: '📋', ket: 'BUM Desa bayar belakangan (utang)' },
    { jenis: 'jual_aset', nama: 'Jual / hapus aset', ikon: '🏷️', ket: 'Aset dijual atau rusak' },
  ];
  void sifat;
</script>

<div class="page">
  {#if !arah}
    <h1>Catat transaksi</h1>
    <div class="grid" style="margin-top:12px">
      <button class="tile" style="min-height:120px;background:var(--hijau-muda)" onclick={() => (arah = 'masuk')}><span class="ico">⬇️</span><span style="font-size:1.1rem">Uang Masuk</span><span class="muted small">penjualan, pendapatan, modal, pinjaman</span></button>
      <button class="tile" style="min-height:120px;background:var(--merah-muda)" onclick={() => (arah = 'keluar')}><span class="ico">⬆️</span><span style="font-size:1.1rem">Uang Keluar</span><span class="muted small">belanja, gaji, listrik, beli aset</span></button>
      <button class="tile" onclick={() => (arah = 'lainnya')}><span class="ico">⋯</span>Lainnya<span class="muted small">pindah kas, tempo, jual aset</span></button>
    </div>
  {:else if !pilih}
    <div class="topbar"><button class="back" aria-label="Kembali" onclick={() => (arah = null)}>←</button><h1>{arah === 'masuk' ? 'Uang Masuk' : arah === 'keluar' ? 'Uang Keluar' : 'Lainnya'}</h1></div>
    <div class="grid-3">
      {#if arah === 'lainnya'}
        {#each lainnya as l (l.jenis)}
          <button class="tile" onclick={() => (pilih = { jenis: l.jenis })}><span class="ico">{l.ikon}</span>{l.nama}<span class="muted small">{l.ket}</span></button>
        {/each}
      {:else}
        {#each kategori as k (k.id)}
          <button class="tile" onclick={() => (pilih = { jenis: arah as JenisTransaksi, kat: k })}><span class="ico">{k.ikon}</span>{k.nama}</button>
        {/each}
      {/if}
    </div>
  {:else}
    <div class="topbar"><button class="back" aria-label="Kembali" onclick={() => (pilih = null)}>←</button><h1>{pilih.kat?.nama ?? lainnya.find((l) => l.jenis === pilih?.jenis)?.nama}</h1></div>
    {#key key}
      <TxForm jenis={pilih.jenis} kategoriId={pilih.kat?.id} onsaved={() => key++} />
    {/key}
  {/if}
</div>
