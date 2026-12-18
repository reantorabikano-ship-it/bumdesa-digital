<script lang="ts">
  import { app, mutate, toast } from '../../lib/data/store.svelte';
  import { alasanTidakBisaHapusKas, hapusKas, tambahRekening, ubahKas } from '../../lib/engine/setup';
  import { PUSAT } from '../../lib/engine/types';
  import { unitName } from '../../lib/engine/ledger';
  import { beritahu, konfirmasi } from '../lib/dialog.svelte';
  import Icon from './Icon.svelte';
  import IconBox from './IconBox.svelte';
  import Modal from './Modal.svelte';
  import Select from './Select.svelte';
  import Switch from './Switch.svelte';

  const LABEL = { bank: 'Rekening bank', tunai: 'Kas tunai', kecil: 'Kas kecil' } as const;
  let baru = $state<{ nama: string; no: string; jenis: 'bank' | 'tunai' | 'kecil'; unitId: string } | null>(null);
  let ubah = $state<{ id: string; nama: string; no: string; aktif: boolean; jenis: string } | null>(null);
  const unitOpts = $derived(app.data.unit.filter((u) => u.aktif).map((u) => ({ v: u.id, l: u.nama })));

  function tambah() {
    if (!baru) return;
    const b = baru;
    if (!b.nama.trim()) return toast(b.jenis === 'bank' ? 'Isi nama bank' : 'Isi nama kas');
    if (/^[\d.,\s]+$/.test(b.nama.trim())) return toast('Isi nama, bukan jumlah uang. Saldonya diisi di Lainnya › Saldo awal');
    mutate((d) => { tambahRekening(d, { nama: b.nama.trim(), noRekening: b.no.trim() || undefined, jenis: b.jenis, unitId: b.unitId }); }, ['Tambah tempat uang', b.nama]);
    toast(`${b.nama.trim()} ditambahkan`);
    baru = null;
  }
  function simpanUbah() {
    if (!ubah) return;
    const u = ubah;
    if (!u.nama.trim()) return toast('Nama tidak boleh kosong');
    if (/^[\d.,\s]+$/.test(u.nama.trim())) return toast('Isi nama, bukan jumlah uang. Saldonya diisi di Lainnya › Saldo awal');
    if (!u.aktif && u.id === 'kas-tunai') return toast('Kas utama tidak bisa dinonaktifkan');
    mutate((d) => { ubahKas(d, u.id, u.nama, u.no); const k = d.tempatUang.find((x) => x.id === u.id); if (k) k.aktif = u.aktif; }, ['Ubah tempat uang', u.nama]);
    ubah = null;
  }
  async function hapus() {
    if (!ubah) return;
    const u = ubah;
    const alasan = alasanTidakBisaHapusKas(app.data, u.id);
    if (alasan) {
      await beritahu('Tidak bisa dihapus', alasan + (u.id === 'kas-tunai' ? '' : ' Nonaktifkan saja agar tidak muncul lagi saat mencatat. Saldo dan riwayatnya tetap tercatat di laporan.'));
      return;
    }
    if (!(await konfirmasi({ judul: `Hapus "${u.nama}"?`, pesan: 'Kas ini belum pernah dipakai, jadi aman untuk dihapus.', ok: 'Hapus', bahaya: true }))) return;
    mutate((d) => hapusKas(d, u.id), ['Hapus tempat uang', u.nama]);
    toast('Dihapus');
    ubah = null;
  }
</script>

<div class="section">
  <div class="section-head">Tempat uang</div>
  <div class="group ic">
    {#each app.data.tempatUang as k (k.id)}
      <button class="row tap" class:disabled={!k.aktif} onclick={() => (ubah = { id: k.id, nama: k.nama, no: k.noRekening ?? '', aktif: k.aktif, jenis: k.jenis })}>
        <IconBox name={k.jenis === 'bank' ? 'landmark' : 'wallet'} tone={k.jenis === 'bank' ? 'blue' : 'teal'} />
        <div class="main"><div class="title">{k.nama}</div><div class="sub">{LABEL[k.jenis]}{k.noRekening ? ' · ' + k.noRekening : ''}{app.data.unit.length > 1 ? ' · ' + unitName(app.data, k.unitId) : ''}{k.aktif ? '' : ' · Nonaktif'}</div></div>
        <Icon name="chevron-right" size={18} class="chev" />
      </button>
    {/each}
    <button class="row tap accent" onclick={() => (baru = { nama: '', no: '', jenis: 'bank', unitId: PUSAT })}><Icon name="circle-plus" size={22} /><span class="main" style="margin-left:4px">Tambah rekening atau kas</span></button>
  </div>
  <div class="section-foot">Kas Tunai Kantor Pusat sudah tersedia. Tambahkan rekening bank apa saja, atau kas terpisah untuk unit tertentu. Semuanya opsional.</div>
</div>

{#if baru}
  <Modal title="Tempat uang baru" onclose={() => (baru = null)}>
    {#snippet aksi()}<button class="nav-btn" style="font-weight:600" onclick={tambah}>Tambah</button>{/snippet}
    <div class="section">
      <div class="seg" style="margin-bottom:14px">
        <button class:on={baru.jenis === 'bank'} onclick={() => baru && (baru.jenis = 'bank')}>Rekening bank</button>
        <button class:on={baru.jenis === 'tunai'} onclick={() => baru && (baru.jenis = 'tunai')}>Kas tunai</button>
        <button class:on={baru.jenis === 'kecil'} onclick={() => baru && (baru.jenis = 'kecil')}>Kas kecil</button>
      </div>
      <div class="group">
        <div class="row field"><label for="k-nama">{baru.jenis === 'bank' ? 'Nama bank' : 'Nama kas'}</label><input id="k-nama" bind:value={baru.nama} placeholder={baru.jenis === 'bank' ? 'BRI, BNI, BSI, Bank Jateng' : 'Kas Toko'} /></div>
        {#if baru.jenis === 'bank'}<div class="row field"><label for="k-no">No. rekening</label><input id="k-no" bind:value={baru.no} inputmode="numeric" placeholder="Opsional" /></div>{/if}
        {#if unitOpts.length > 1}<div class="row field"><label for="k-unit">Dipegang oleh</label><Select id="k-unit" bind:value={baru.unitId} options={unitOpts} /></div>{/if}
      </div>
      <div class="section-foot">Saldo uang sebelum memakai aplikasi diisi di Lainnya › Saldo awal.</div>
    </div>
    <button class="btn block" onclick={tambah}>Tambah</button>
  </Modal>
{/if}

{#if ubah}
  <Modal title="Ubah tempat uang" onclose={() => (ubah = null)}>
    {#snippet aksi()}<button class="nav-btn" style="font-weight:600" onclick={simpanUbah}>Simpan</button>{/snippet}
    <div class="section">
      <div class="group">
        <div class="row field"><label for="ku-nama">Nama</label><input id="ku-nama" bind:value={ubah.nama} /></div>
        {#if ubah.jenis === 'bank'}<div class="row field"><label for="ku-no">No. rekening</label><input id="ku-no" bind:value={ubah.no} inputmode="numeric" placeholder="Opsional" /></div>{/if}
        {#if ubah.id !== 'kas-tunai'}<div class="row"><span class="main">Aktif</span><Switch bind:checked={ubah.aktif} label="Aktif" /></div>{/if}
      </div>
      <div class="section-foot">Ini hanya nama tempat uang. Saldo uang sebelum memakai aplikasi diisi di Lainnya › Saldo awal.</div>
    </div>
    {#if ubah.id !== 'kas-tunai'}<div class="section"><div class="group"><button class="row tap danger center-text" onclick={hapus}>Hapus</button></div></div>{/if}
  </Modal>
{/if}
