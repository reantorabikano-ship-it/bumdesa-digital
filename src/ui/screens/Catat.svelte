<script lang="ts">
  import { app } from '../../lib/data/store.svelte';
  import type { JenisTransaksi, Kategori } from '../../lib/engine/types';
  import TxForm from '../components/TxForm.svelte';
  import TopBar from '../components/TopBar.svelte';
  import Icon from '../components/Icon.svelte';
  import IconBox from '../components/IconBox.svelte';
  import { nav } from '../nav.svelte';

  let arah = $state<'masuk' | 'keluar' | 'lainnya'>(nav.catatArah ?? 'masuk');
  nav.catatArah = null;
  let pilih = $state<{ jenis: JenisTransaksi; kat?: Kategori; nama: string } | null>(null);
  let key = $state(0);

  const adaDagang = $derived(app.data.unit.some((u) => u.aktif && (u.sifat === 'dagang' || u.sifat === 'produksi')));
  const kategori = $derived(
    app.data.kategori.filter((k) => k.aktif && k.arah === arah && (!k.untukSifat || (adaDagang && k.untukSifat.some((s) => s === 'dagang' || s === 'produksi')))),
  );
  // kelompokkan: yang paling sering dipakai di atas
  const sering = $derived.by(() => {
    const n = new Map<string, number>();
    for (const t of app.data.transaksi.slice(-300)) if (t.kategoriId) n.set(t.kategoriId, (n.get(t.kategoriId) ?? 0) + 1);
    return n;
  });
  const urut = $derived([...kategori].sort((a, b) => (sering.get(b.id) ?? 0) - (sering.get(a.id) ?? 0)));
  const lainnya: { jenis: JenisTransaksi; nama: string; ikon: string; ket: string; tone: 'blue' | 'teal' | 'orange' | 'indigo' }[] = [
    { jenis: 'pindah', nama: 'Pindah kas', ikon: 'arrow-left-right', ket: 'Tunai ke bank, setor ke Kantor Pusat', tone: 'blue' },
    { jenis: 'jual_tempo', nama: 'Penjualan tempo', ikon: 'file-text', ket: 'Pembeli membayar belakangan (piutang)', tone: 'teal' },
    { jenis: 'beli_tempo', nama: 'Pembelian tempo', ikon: 'clipboard-list', ket: 'BUM Desa membayar belakangan (utang)', tone: 'orange' },
    { jenis: 'jual_aset', nama: 'Jual atau hapus aset', ikon: 'tag', ket: 'Aset dijual, hilang, atau rusak', tone: 'indigo' },
  ];
</script>

{#if !pilih}
  <div class="page">
    <div class="page-head"><h1 class="t-large">Catat</h1></div>
    <div class="seg" style="margin-bottom:20px">
      <button class:on={arah === 'masuk'} onclick={() => (arah = 'masuk')}>Uang masuk</button>
      <button class:on={arah === 'keluar'} onclick={() => (arah = 'keluar')}>Uang keluar</button>
      <button class:on={arah === 'lainnya'} onclick={() => (arah = 'lainnya')}>Lainnya</button>
    </div>
    <div class="section enter" >
      {#key arah}
        {#if arah === 'lainnya'}
          <div class="group ic">
            {#each lainnya as l (l.jenis)}
              <button class="row tap" onclick={() => (pilih = { jenis: l.jenis, nama: l.nama })}>
                <IconBox name={l.ikon} tone={l.tone} />
                <div class="main"><div class="title">{l.nama}</div><div class="sub">{l.ket}</div></div>
                <Icon name="chevron-right" size={18} class="chev" />
              </button>
            {/each}
          </div>
        {:else}
          <div class="group ic">
            {#each urut as k (k.id)}
              <button class="row tap" onclick={() => (pilih = { jenis: arah as JenisTransaksi, kat: k, nama: k.nama })}>
                <IconBox name={k.ikon} tone={arah === 'masuk' ? 'green' : 'red'} />
                <div class="main"><div class="title">{k.nama}</div></div>
                <Icon name="chevron-right" size={18} class="chev" />
              </button>
            {/each}
          </div>
          <div class="section-foot">Kategori bisa ditambah atau disembunyikan di Lainnya › Pengaturan.</div>
        {/if}
      {/key}
    </div>
  </div>
{:else}
  <div class="page">
    <TopBar title={pilih.nama} onback={() => (pilih = null)} />
    {#key key}
      <TxForm jenis={pilih.jenis} kategoriId={pilih.kat?.id} onsaved={() => key++} />
    {/key}
  </div>
{/if}
