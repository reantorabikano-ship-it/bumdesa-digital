<script lang="ts">
  import { app, mutate, toast } from '../../lib/data/store.svelte';
  import { KATALOG_USAHA } from '../../lib/engine/catalog';
  import { alasanTidakBisaHapusUnit, hapusUnit, tambahUnit, ubahNamaUnit } from '../../lib/engine/setup';
  import { PUSAT, type Unit } from '../../lib/engine/types';
  import { beritahu, konfirmasi } from '../lib/dialog.svelte';
  import Icon from './Icon.svelte';
  import IconBox from './IconBox.svelte';
  import Modal from './Modal.svelte';
  import Switch from './Switch.svelte';

  const SIFAT: Record<string, string> = { dagang: 'Dagang', jasa: 'Jasa', produksi: 'Produksi', pusat: 'Kantor Pusat' };
  const ikonUnit = (u: Unit) => (u.id === PUSAT ? 'building-2' : KATALOG_USAHA.find((k) => k.key === u.katalog)?.ikon ?? 'store');

  // tambah
  let baru = $state<{ katalog: string; nama: string; sifat: 'dagang' | 'jasa' | 'produksi' } | null>(null);
  function mulaiTambah(key: string) {
    const k = KATALOG_USAHA.find((x) => x.key === key);
    baru = { katalog: key, nama: k?.nama ?? '', sifat: k?.sifat ?? 'jasa' };
  }
  function tambah() {
    if (!baru) return;
    const n = baru.nama.trim();
    if (!n) return toast('Isi nama unit usaha');
    const b = baru;
    mutate((d) => { tambahUnit(d, { nama: n, katalog: b.katalog === 'custom' ? undefined : b.katalog, sifat: b.sifat }); }, ['Tambah unit', n]);
    toast(`Unit "${n}" ditambahkan`);
    baru = null;
  }

  // ubah
  let ubah = $state<{ id: string; nama: string; aktif: boolean } | null>(null);
  function simpanUbah() {
    if (!ubah) return;
    const u = ubah;
    if (!u.nama.trim()) return toast('Nama tidak boleh kosong');
    mutate((d) => { ubahNamaUnit(d, u.id, u.nama); const x = d.unit.find((v) => v.id === u.id); if (x) x.aktif = u.aktif; }, ['Ubah unit', u.nama]);
    ubah = null;
  }
  async function hapus() {
    if (!ubah) return;
    const id = ubah.id;
    const alasan = alasanTidakBisaHapusUnit(app.data, id);
    if (alasan) {
      await beritahu('Unit tidak bisa dihapus', alasan + ' Agar catatan keuangan tetap utuh, nonaktifkan saja unit ini. Unit nonaktif tidak muncul lagi saat mencatat, tetapi tetap ada di laporan.');
      return;
    }
    if (!(await konfirmasi({ judul: `Hapus "${ubah.nama}"?`, pesan: 'Unit ini belum pernah dipakai, jadi bisa dihapus tanpa memengaruhi laporan.', ok: 'Hapus', bahaya: true }))) return;
    try {
      mutate((d) => hapusUnit(d, id), ['Hapus unit', ubah.nama]);
      toast('Unit dihapus');
      ubah = null;
    } catch (e) { toast((e as Error).message); }
  }

  const units = $derived(app.data.unit);
</script>

<div class="section">
  <div class="section-head">Unit usaha Anda</div>
  <div class="group ic">
    {#each units as u (u.id)}
      <button class="row tap" class:disabled={!u.aktif} onclick={() => (u.id === PUSAT ? toast('Kantor Pusat selalu ada dan tidak bisa diubah') : (ubah = { id: u.id, nama: u.nama, aktif: u.aktif }))}>
        <IconBox name={ikonUnit(u)} tone={u.id === PUSAT ? 'gray' : 'green'} />
        <div class="main"><div class="title">{u.nama}</div><div class="sub">{u.id === PUSAT ? 'Selalu ada · menampung transaksi umum' : SIFAT[u.sifat]}{u.aktif ? '' : ' · Nonaktif'}</div></div>
        {#if u.id !== PUSAT}<Icon name="chevron-right" size={18} class="chev" />{/if}
      </button>
    {/each}
  </div>
  <div class="section-foot">Unit usaha bersifat opsional dan jumlahnya bebas. Ketuk unit untuk mengganti nama, menonaktifkan, atau menghapus.</div>
</div>

<div class="section">
  <div class="section-head">Tambah unit</div>
  <div class="group ic">
    <button class="row tap" onclick={() => mulaiTambah('custom')}>
      <IconBox name="plus" tone="accent" />
      <div class="main"><div class="title accent">Buat unit sendiri</div><div class="sub">Nama dan jenis usaha bebas</div></div>
    </button>
    {#each KATALOG_USAHA as k (k.key)}
      <button class="row tap" onclick={() => mulaiTambah(k.key)}>
        <IconBox name={k.ikon} tone="gray" />
        <div class="main"><div class="title">{k.nama}</div><div class="sub">{SIFAT[k.sifat]}</div></div>
        <Icon name="plus" size={20} class="accent" />
      </button>
    {/each}
  </div>
  <div class="section-foot">Daftar ini mengikuti akun pendapatan pada Kepmendesa 136/2022.</div>
</div>

{#if baru}
  <Modal title="Unit baru" onclose={() => (baru = null)}>
    {#snippet aksi()}<button class="nav-btn" style="font-weight:600" onclick={tambah}>Tambah</button>{/snippet}
    <div class="section">
      <div class="group">
        <div class="row field"><label for="u-nama">Nama unit</label><input id="u-nama" bind:value={baru.nama} placeholder="Unit Toko Sembako" /></div>
      </div>
    </div>
    {#if baru.katalog === 'custom'}
      <div class="section">
        <div class="section-head">Jenis usaha</div>
        <div class="seg">
          <button class:on={baru.sifat === 'dagang'} onclick={() => baru && (baru.sifat = 'dagang')}>Dagang</button>
          <button class:on={baru.sifat === 'jasa'} onclick={() => baru && (baru.sifat = 'jasa')}>Jasa</button>
          <button class:on={baru.sifat === 'produksi'} onclick={() => baru && (baru.sifat = 'produksi')}>Produksi</button>
        </div>
        <div class="section-foot">Dagang: membeli lalu menjual barang. Produksi: mengolah bahan menjadi produk. Jasa: menjual layanan.</div>
      </div>
    {/if}
    <button class="btn block" onclick={tambah}>Tambah unit</button>
  </Modal>
{/if}

{#if ubah}
  <Modal title="Ubah unit" onclose={() => (ubah = null)}>
    {#snippet aksi()}<button class="nav-btn" style="font-weight:600" onclick={simpanUbah}>Simpan</button>{/snippet}
    <div class="section">
      <div class="group">
        <div class="row field"><label for="u-ubah">Nama unit</label><input id="u-ubah" bind:value={ubah.nama} /></div>
        <div class="row"><span class="main">Aktif</span><Switch bind:checked={ubah.aktif} label="Aktif" /></div>
      </div>
      <div class="section-foot">Unit nonaktif tidak muncul saat mencatat, tetapi riwayat dan laporannya tetap ada.</div>
    </div>
    <div class="section">
      <div class="group"><button class="row tap danger center-text" onclick={hapus}>Hapus unit</button></div>
    </div>
  </Modal>
{/if}
