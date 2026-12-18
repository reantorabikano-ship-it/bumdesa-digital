<script lang="ts">
  import NumInput from '../components/NumInput.svelte';
  import { app, mutate, toast } from '../../lib/data/store.svelte';
  import { stokBarang, avgCost } from '../../lib/engine/posting';
  import { alasanTidakBisaHapusBarang, hapusBarang } from '../../lib/engine/setup';
  import type { Barang } from '../../lib/engine/types';
  import { rupiah, uid } from '../../lib/engine/util';
  import { beritahu, konfirmasi } from '../lib/dialog.svelte';
  import TopBar from '../components/TopBar.svelte';
  import RpInput from '../components/RpInput.svelte';
  import Icon from '../components/Icon.svelte';
  import Modal from '../components/Modal.svelte';
  import Select from '../components/Select.svelte';
  import Switch from '../components/Switch.svelte';

  const units = $derived(app.data.unit.filter((u) => u.aktif && u.sifat === 'dagang'));
  let unitId = $state(app.data.unit.find((u) => u.aktif && u.sifat === 'dagang')?.id ?? '');
  const unit = $derived(app.data.unit.find((u) => u.id === unitId));
  const stok = $derived(stokBarang(app.data));
  const list = $derived(app.data.barang.filter((b) => b.unitId === unitId));
  const bolehStokAwal = $derived(!app.data.transaksi.some((t) => t.jenis !== 'saldo_awal' && t.unitId === unitId));
  let baru = $state<{ nama: string; satuan: string; hargaJual: number; qtyAwal: number; hargaPokokAwal: number } | null>(null);
  let pilih = $state<Barang | null>(null);
  let ed = $state({ nama: '', satuan: '', hargaJual: 0, aktif: true });
  function buka(b: Barang) { pilih = b; ed = { nama: b.nama, satuan: b.satuan, hargaJual: b.hargaJual, aktif: b.aktif }; }
  function simpanUbah() {
    if (!pilih) return;
    const id = pilih.id; const e = $state.snapshot(ed);
    if (!e.nama.trim()) return toast('Nama tidak boleh kosong');
    mutate((d) => { const x = d.barang.find((y) => y.id === id); if (x) Object.assign(x, { ...e, nama: e.nama.trim() }); }, ['Ubah barang', e.nama]);
    pilih = null;
  }
  const rp = (n: number) => rupiah(n).replace('Rp', 'Rp ');

  function tambah() {
    if (!baru) return;
    const b = $state.snapshot(baru);
    if (!b.nama.trim()) return toast('Isi nama barang');
    mutate((d) => { d.barang.push({ id: uid(), unitId, aktif: true, ...b, nama: b.nama.trim(), qtyAwal: bolehStokAwal ? b.qtyAwal : 0 }); }, ['Tambah barang', b.nama]);
    toast('Barang ditambahkan');
    baru = null;
  }
  async function setMode(m: 'opname' | 'barang') {
    if (unit?.modeStok === m) return;
    if (!(await konfirmasi({ judul: m === 'barang' ? 'Pakai stok per barang?' : 'Pakai stok opname?', pesan: m === 'barang' ? 'Barang dipilih setiap membeli dan menjual. Harga pokok dihitung rata-rata. Lakukan stok opname dulu sebagai titik awal.' : 'Cukup isi nilai sisa stok setiap tutup bulan. Harga pokok dihitung otomatis.', ok: 'Ganti' }))) return;
    mutate((d) => { const u = d.unit.find((x) => x.id === unitId); if (u) u.modeStok = m; }, ['Ubah mode stok', unit?.nama + ' → ' + m]);
  }
  async function hapus() {
    if (!pilih) return;
    const b = pilih;
    const alasan = alasanTidakBisaHapusBarang(app.data, b.id);
    if (alasan) return beritahu('Tidak bisa dihapus', alasan);
    if (!(await konfirmasi({ judul: `Hapus "${b.nama}"?`, ok: 'Hapus', bahaya: true }))) return;
    mutate((d) => hapusBarang(d, b.id), ['Hapus barang', b.nama]);
    pilih = null;
  }
</script>

<div class="page">
  <TopBar title="Stok & barang" large />
  {#if !units.length}
    <div class="group"><div class="empty"><Icon name="package" size={36} /><div class="t-head">Belum ada unit dagang</div><div class="t-foot">Tambahkan unit usaha berjenis dagang di Lainnya › Unit usaha.</div></div></div>
  {:else}
    {#if units.length > 1}<div class="section"><div class="group"><div class="row field"><label for="b-unit">Unit</label><Select id="b-unit" bind:value={unitId} options={units.map((u) => ({ v: u.id, l: u.nama }))} /></div></div></div>{/if}
    <div class="section">
      <div class="section-head">Cara mencatat stok</div>
      <div class="seg">
        <button class:on={unit?.modeStok === 'opname'} onclick={() => setMode('opname')}>Stok opname</button>
        <button class:on={unit?.modeStok === 'barang'} onclick={() => setMode('barang')}>Per barang</button>
      </div>
      <div class="section-foot">{unit?.modeStok === 'barang' ? 'Pilih barang setiap membeli dan menjual. Harga pokok dihitung rata-rata.' : 'Cukup isi nilai sisa stok saat tutup bulan. Cocok untuk toko dengan banyak jenis barang.'}</div>
    </div>
    {#if unit?.modeStok === 'barang'}
      <div class="section">
        <div class="section-head">Daftar barang</div>
        <div class="group">
          {#each list as b (b.id)}
            {@const s = stok.get(b.id)}
            <button class="row tap" class:disabled={!b.aktif} onclick={() => buka(b)}>
              <div class="main"><div class="title">{b.nama}</div><div class="sub">Pokok {rp(avgCost(s))} · Jual {rp(b.hargaJual)}{b.aktif ? '' : ' · Diarsipkan'}</div></div>
              <span class="num" style="font-weight:600" class:neg={(s?.qty ?? 0) < 0}>{s?.qty ?? 0} <span class="muted" style="font-weight:400">{b.satuan}</span></span>
              <Icon name="chevron-right" size={18} class="chev" />
            </button>
          {/each}
          <button class="row tap accent" onclick={() => (baru = { nama: '', satuan: 'pcs', hargaJual: 0, qtyAwal: 0, hargaPokokAwal: 0 })}><Icon name="circle-plus" size={22} /><span class="main" style="margin-left:4px">Tambah barang</span></button>
        </div>
      </div>
    {/if}
  {/if}
</div>

{#if baru}
  <Modal title="Barang baru" onclose={() => (baru = null)}>
    {#snippet aksi()}<button class="nav-btn" style="font-weight:600" onclick={tambah}>Tambah</button>{/snippet}
    <div class="section">
      <div class="group">
        <div class="row field"><label for="bn">Nama barang</label><input id="bn" bind:value={baru.nama} placeholder="Beras 5 kg" /></div>
        <div class="row field"><label for="bs">Satuan</label><input id="bs" bind:value={baru.satuan} /></div>
        <div class="row field"><label for="bj">Harga jual</label><RpInput id="bj" bind:value={baru.hargaJual} /></div>
      </div>
    </div>
    {#if bolehStokAwal}
      <div class="section">
        <div class="section-head">Stok awal</div>
        <div class="group">
          <div class="row field"><label for="bq">Jumlah</label><NumInput id="bq" desimal bind:value={baru.qtyAwal} /></div>
          <div class="row field"><label for="bp">Harga beli</label><RpInput id="bp" bind:value={baru.hargaPokokAwal} /></div>
        </div>
        <div class="section-foot">Pastikan total stok awal sama dengan nilai persediaan di Saldo awal.</div>
      </div>
    {/if}
    <button class="btn block" onclick={tambah}>Tambah barang</button>
  </Modal>
{/if}

{#if pilih}
  <Modal title="Ubah barang" onclose={() => (pilih = null)}>
    {#snippet aksi()}<button class="nav-btn" style="font-weight:600" onclick={simpanUbah}>Simpan</button>{/snippet}
    <div class="section">
      <div class="group">
        <div class="row field"><label for="un">Nama</label><input id="un" bind:value={ed.nama} /></div>
        <div class="row field"><label for="us">Satuan</label><input id="us" bind:value={ed.satuan} /></div>
        <div class="row field"><label for="uh">Harga jual</label><RpInput id="uh" bind:value={ed.hargaJual} /></div>
        <div class="row"><span class="main">Tampilkan saat mencatat</span><Switch bind:checked={ed.aktif} label="Aktif" /></div>
      </div>
      <div class="section-foot">Barang yang dimatikan diarsipkan: tidak muncul saat mencatat, tetapi riwayatnya tetap ada.</div>
    </div>
    <div class="section"><div class="group"><button class="row tap danger center-text" onclick={hapus}>Hapus barang</button></div></div>
  </Modal>
{/if}
