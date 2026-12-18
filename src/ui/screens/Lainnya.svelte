<script lang="ts">
  import { app } from '../../lib/data/store.svelte';
  import { tglIndo } from '../../lib/engine/util';
  import { PERANGKAT } from '../../lib/data/desktop';
  import { push } from '../nav.svelte';
  import { tema, setTema } from '../lib/theme.svelte';
  import Icon from '../components/Icon.svelte';
  import IconBox from '../components/IconBox.svelte';

  type Tone = 'accent' | 'green' | 'red' | 'orange' | 'blue' | 'indigo' | 'gray' | 'teal' | 'yellow';
  const grup: { judul: string; item: { s: string; ikon: string; tone: Tone; nama: string; val?: () => string; sub?: () => string; tampil?: () => boolean }[] }[] = [
    {
      judul: 'Pembukuan',
      item: [
        { s: 'riwayat', ikon: 'history', tone: 'blue', nama: 'Riwayat transaksi', val: () => String(app.data.transaksi.filter((t) => !t.batal).length) },
        { s: 'akhir-periode', ikon: 'calendar-check', tone: 'red', nama: 'Tutup bulan & tutup buku' },
        { s: 'piutang', ikon: 'handshake', tone: 'orange', nama: 'Piutang & utang' },
        { s: 'aset', ikon: 'building-2', tone: 'indigo', nama: 'Aset tetap', val: () => String(app.data.aset.filter((a) => !a.tanggalLepas).length || '') },
        { s: 'barang', ikon: 'package', tone: 'yellow', nama: 'Stok & daftar barang', tampil: () => app.data.unit.some((u) => u.aktif && u.sifat === 'dagang') },
      ],
    },
    {
      judul: 'BUM Desa',
      item: [
        { s: 'unit', ikon: 'store', tone: 'green', nama: 'Unit usaha', val: () => String(app.data.unit.filter((u) => u.aktif).length) },
        { s: 'rekening', ikon: 'landmark', tone: 'teal', nama: 'Kas & rekening bank', val: () => String(app.data.tempatUang.filter((k) => k.aktif).length) },
        { s: 'aturan', ikon: 'scroll-text', tone: 'indigo', nama: 'Aturan AD/ART', val: () => (app.data.aturan.length ? '' : 'Belum diisi') },
        { s: 'saldo-awal', ikon: 'book-open', tone: 'gray', nama: 'Saldo awal' },
        { s: 'pengaturan', ikon: 'settings', tone: 'gray', nama: 'Pengaturan' },
      ],
    },
    {
      judul: 'Data',
      item: [
        { s: 'cadangan', ikon: 'archive', tone: 'blue', nama: 'Cadangan & pulihkan', sub: () => (app.data.cadanganTerakhir ? 'Terakhir ' + tglIndo(app.data.cadanganTerakhir.slice(0, 10)) : 'Belum pernah dicadangkan') },
        { s: 'impor', ikon: 'download', tone: 'green', nama: 'Impor dari Excel' },
        { s: 'panduan', ikon: 'circle-help', tone: 'accent', nama: 'Panduan' },
      ],
    },
  ];
</script>

<div class="page">
  <div class="page-head"><h1 class="t-large">Lainnya</h1></div>

  <div class="section">
    <button class="group profil" onclick={() => push('pengaturan')}>
      <img src="./icon.png" alt="" width="56" height="56" />
      <div class="main">
        <div class="t-head ellipsis">{app.data.profil.nama || 'BUM Desa'}</div>
        <div class="t-foot muted ellipsis">{[app.data.profil.desa && 'Desa ' + app.data.profil.desa, app.data.profil.kabupaten].filter(Boolean).join(', ') || 'Lengkapi profil BUM Desa'}</div>
      </div>
      <Icon name="chevron-right" size={18} class="chev" />
    </button>
  </div>

  {#each grup as g (g.judul)}
    <div class="section">
      <div class="section-head">{g.judul}</div>
      <div class="group ic">
        {#each g.item.filter((i) => !i.tampil || i.tampil()) as i (i.s)}
          <button class="row tap" onclick={() => push(i.s)}>
            <IconBox name={i.ikon} tone={i.tone} />
            {#if i.sub}<div class="main"><div class="title">{i.nama}</div><div class="sub">{i.sub()}</div></div>{:else}<span class="main title">{i.nama}</span>{/if}
            {#if i.val?.()}<span class="val t-sub">{i.val()}</span>{/if}
            <Icon name="chevron-right" size={18} class="chev" />
          </button>
        {/each}
      </div>
    </div>
  {/each}

  <div class="section">
    <div class="section-head">Tampilan</div>
    <div class="group">
      <div class="row">
        <div class="seg" style="flex:1">
          <button class:on={tema.pilihan === 'otomatis'} onclick={() => setTema('otomatis')}>Otomatis</button>
          <button class:on={tema.pilihan === 'terang'} onclick={() => setTema('terang')}>Terang</button>
          <button class:on={tema.pilihan === 'gelap'} onclick={() => setTema('gelap')}>Gelap</button>
        </div>
      </div>
    </div>
    <div class="section-foot">Otomatis mengikuti pengaturan tema di {PERANGKAT}.</div>
  </div>

  <p class="t-cap muted center" style="margin-top:8px;line-height:1.6">BUM Desa Digital {__APP_VERSION__}<br />Berjalan sepenuhnya tanpa internet · Mengacu Kepmendesa PDTT 136/2022</p>
</div>

<style>
  .profil { display: flex; align-items: center; gap: 14px; width: 100%; padding: 14px 16px; border: 0; text-align: left; color: var(--label); cursor: pointer; }
  .profil img { border-radius: 13px; flex: none; }
  .profil .main { flex: 1; min-width: 0; }
  .profil:active { background: var(--press); }
  :global(.profil .chev) { color: var(--label-3); }
</style>
