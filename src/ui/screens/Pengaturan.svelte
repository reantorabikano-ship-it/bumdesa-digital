<script lang="ts">
  import NumInput from '../components/NumInput.svelte';
  import { app, mutate, persist, toast } from '../../lib/data/store.svelte';
  import { accountIndex } from '../../lib/engine/ledger';
  import { alasanTidakBisaHapusKategori, hapusKategori, dataKosong } from '../../lib/engine/setup';
  import type { Kategori } from '../../lib/engine/types';
  import { uid } from '../../lib/engine/util';
  import { clearAll } from '../../lib/data/db';
  import { PERANGKAT } from '../../lib/data/desktop';
  import { hashPin } from '../pin';
  import { beritahu, konfirmasi, tanya } from '../lib/dialog.svelte';
  import { tema, setTema } from '../lib/theme.svelte';
  import { PILIHAN_IKON } from '../lib/icons';
  import TopBar from '../components/TopBar.svelte';
  import Icon from '../components/Icon.svelte';
  import IconBox from '../components/IconBox.svelte';
  import Modal from '../components/Modal.svelte';
  import Select from '../components/Select.svelte';
  import Switch from '../components/Switch.svelte';

  const p = app.data.profil;
  const idx = accountIndex(app.data);
  const akunOpts = [...idx.values()].filter((a) => !a.header && /^[4-7]\.|^1\.1\.0[5-7]\./.test(a.code)).map((a) => ({ v: a.code, l: `${a.code} ${a.name}` }));
  let arahKat = $state<'masuk' | 'keluar'>('keluar');
  const daftarKat = $derived(app.data.kategori.filter((k) => k.arah === arahKat));
  let baru = $state<{ nama: string; akun: string; ikon: string } | null>(null);
  let pilihKat = $state<Kategori | null>(null);

  function tambahKategori() {
    if (!baru) return;
    const b = baru;
    if (!b.nama.trim()) return toast('Isi nama kategori');
    mutate((d) => { d.kategori.push({ id: uid(), nama: b.nama.trim(), arah: arahKat, akun: b.akun, ikon: b.ikon, aktif: true }); }, ['Tambah kategori', b.nama]);
    toast('Kategori ditambahkan');
    baru = null;
  }
  function setAktif(k: Kategori, v: boolean) {
    mutate((d) => { const x = d.kategori.find((y) => y.id === k.id); if (x) x.aktif = v; });
  }
  async function hapusKat(k: Kategori) {
    const alasan = alasanTidakBisaHapusKategori(app.data, k.id);
    if (alasan) return beritahu('Tidak bisa dihapus', alasan);
    if (!(await konfirmasi({ judul: `Hapus "${k.nama}"?`, ok: 'Hapus', bahaya: true }))) return;
    mutate((d) => hapusKategori(d, k.id), ['Hapus kategori', k.nama]);
    pilihKat = null;
    toast('Kategori dihapus');
  }
  async function aturPin() {
    const pin = await tanya({ judul: app.data.pin ? 'Ganti PIN' : 'Pasang PIN', pesan: '4 sampai 8 angka. PIN diminta setiap aplikasi dibuka.', ok: 'Simpan', input: { sandi: true, angka: true, placeholder: 'PIN baru' } });
    if (pin === null) return;
    if (!/^\d{4,8}$/.test(pin)) return toast('PIN harus 4 sampai 8 angka');
    const ulang = await tanya({ judul: 'Ulangi PIN', ok: 'Simpan', input: { sandi: true, angka: true } });
    if (ulang !== pin) return toast('PIN tidak sama, coba lagi');
    const h = await hashPin(pin);
    mutate((d) => { d.pin = h; d.pinPanjang = pin.length; }, ['Ubah PIN', 'dipasang']);
    toast('PIN disimpan');
  }
  async function hapusPin() {
    if (!(await konfirmasi({ judul: 'Hapus PIN?', pesan: 'Aplikasi akan terbuka tanpa PIN.', ok: 'Hapus', bahaya: true }))) return;
    mutate((d) => { d.pin = undefined; d.pinPanjang = undefined; }, ['Ubah PIN', 'dihapus']);
    toast('PIN dihapus');
  }
  async function hapusSemua() {
    const v = await tanya({ judul: 'Hapus semua data?', pesan: 'Semua transaksi, laporan, dan pengaturan di ' + PERANGKAT + ' ini akan hilang dan tidak bisa dikembalikan. Buat cadangan lebih dulu. Ketik HAPUS untuk melanjutkan.', ok: 'Hapus semua', bahaya: true, input: { placeholder: 'HAPUS' } });
    if (v?.trim().toUpperCase() !== 'HAPUS') return;
    await clearAll();
    app.data = dataKosong();
    toast('Semua data dihapus');
  }
</script>

<div class="page">
  <TopBar title="Pengaturan" large />

  <div class="section">
    <div class="section-head">Profil BUM Desa</div>
    <div class="group">
      <div class="row field"><label for="pf-nama">Nama</label><input id="pf-nama" bind:value={p.nama} onchange={persist} /></div>
      <div class="row field"><label for="pf-desa">Desa</label><input id="pf-desa" bind:value={p.desa} onchange={persist} /></div>
      <div class="row field"><label for="pf-kec">Kecamatan</label><input id="pf-kec" bind:value={p.kecamatan} onchange={persist} /></div>
      <div class="row field"><label for="pf-kab">Kabupaten</label><input id="pf-kab" bind:value={p.kabupaten} onchange={persist} /></div>
      <div class="row field"><label for="pf-al">Alamat</label><input id="pf-al" bind:value={p.alamat} onchange={persist} /></div>
      <div class="row field"><label for="pf-perdes">No. Perdes</label><input id="pf-perdes" bind:value={p.nomorPerdes} onchange={persist} /></div>
    </div>
  </div>

  <div class="section">
    <div class="section-head">Penandatangan laporan</div>
    <div class="group">
      <div class="row field"><label for="pf-dir">Direktur</label><input id="pf-dir" bind:value={p.direktur} onchange={persist} /></div>
      <div class="row field"><label for="pf-ben">Bendahara</label><input id="pf-ben" bind:value={p.bendahara} onchange={persist} /></div>
      <div class="row field"><label for="pf-pen">Pengawas</label><input id="pf-pen" bind:value={p.pengawas} onchange={persist} /></div>
    </div>
  </div>

  <div class="section">
    <div class="section-head">Tampilan</div>
    <div class="group">
      <div class="row"><div class="seg" style="flex:1">
        <button class:on={tema.pilihan === 'otomatis'} onclick={() => setTema('otomatis')}>Otomatis</button>
        <button class:on={tema.pilihan === 'terang'} onclick={() => setTema('terang')}>Terang</button>
        <button class:on={tema.pilihan === 'gelap'} onclick={() => setTema('gelap')}>Gelap</button>
      </div></div>
    </div>
  </div>

  <div class="section">
    <div class="section-head">Kategori transaksi</div>
    <div class="seg" style="margin-bottom:10px">
      <button class:on={arahKat === 'keluar'} onclick={() => (arahKat = 'keluar')}>Uang keluar</button>
      <button class:on={arahKat === 'masuk'} onclick={() => (arahKat = 'masuk')}>Uang masuk</button>
    </div>
    <div class="group ic">
      {#each daftarKat as k (k.id)}
        <div class="row" class:disabled={!k.aktif}>
          <IconBox name={k.ikon} tone={k.arah === 'masuk' ? 'green' : 'red'} />
          <button class="main" style="all:unset;flex:1;min-width:0;cursor:pointer" onclick={() => (pilihKat = k)}>
            <div class="title">{k.nama}</div><div class="sub">{k.akun === 'PENDAPATAN_UNIT' ? 'Akun pendapatan unit' : `${k.akun} ${idx.get(k.akun)?.name ?? ''}`}</div>
          </button>
          <Switch checked={k.aktif} label="Tampilkan {k.nama}" onchange={() => setAktif(k, !k.aktif)} />
        </div>
      {/each}
      <button class="row tap accent" onclick={() => (baru = { nama: '', akun: arahKat === 'keluar' ? '6.1.99.99' : '7.1.99.99', ikon: 'tag' })}><Icon name="circle-plus" size={22} /><span class="main" style="margin-left:4px">Tambah kategori {arahKat === 'keluar' ? 'uang keluar' : 'uang masuk'}</span></button>
    </div>
    <div class="section-foot">Matikan sakelar untuk menyembunyikan kategori dari menu Catat. Ketuk nama kategori buatan sendiri untuk menghapusnya.</div>
  </div>

  <div class="section">
    <div class="section-head">Kualitas piutang (SK Direktur)</div>
    <div class="group">
      <div class="row field"><label for="tp-1">Lancar sampai</label><NumInput id="tp-1" bind:value={app.data.tarifPiutang.lancarHari} onchange={persist} /><span class="muted">hari</span></div>
      <div class="row field"><label for="tp-2">Kurang lancar sampai</label><NumInput id="tp-2" bind:value={app.data.tarifPiutang.kurangLancarHari} onchange={persist} /><span class="muted">hari</span></div>
      <div class="row field"><label for="tp-3">Diragukan sampai</label><NumInput id="tp-3" bind:value={app.data.tarifPiutang.diragukanHari} onchange={persist} /><span class="muted">hari</span></div>
    </div>
    <div class="section-foot">Dihitung dari hari lewat jatuh tempo. Lebih dari batas "diragukan" dianggap macet.</div>
  </div>

  <div class="section">
    <div class="section-head">Tarif penyisihan piutang</div>
    <div class="group">
      {#each ['Lancar', 'Kurang lancar', 'Diragukan', 'Macet'] as l, i (l)}
        <div class="row field"><label for="tr-{i}">{l}</label><NumInput id="tr-{i}" desimal bind:value={app.data.tarifPiutang.persen[i]} onchange={persist} /><span class="muted">%</span></div>
      {/each}
    </div>
  </div>

  <div class="section">
    <div class="section-head">Catatan untuk CaLK</div>
    <div class="group">
      <div class="row field stacked"><label for="pf-keb">Kebijakan akuntansi tambahan</label><textarea id="pf-keb" rows="3" bind:value={p.kebijakanTambahan} onchange={persist} placeholder="Opsional"></textarea></div>
      <div class="row field stacked"><label for="pf-ung">Pengungkapan lain</label><textarea id="pf-ung" rows="3" bind:value={p.pengungkapanLain} onchange={persist} placeholder="Opsional"></textarea></div>
    </div>
  </div>

  <div class="section">
    <div class="section-head">Keamanan</div>
    <div class="group">
      <button class="row tap" onclick={aturPin}><IconBox name="lock" tone="gray" /><span class="main">{app.data.pin ? 'Ganti PIN' : 'Pasang PIN'}</span><span class="val t-sub">{app.data.pin ? 'Aktif' : 'Mati'}</span><Icon name="chevron-right" size={18} class="chev" /></button>
      {#if app.data.pin}<button class="row tap danger" onclick={hapusPin}><span class="main" style="margin-left:42px">Hapus PIN</span></button>{/if}
    </div>
  </div>

  <div class="section">
    <div class="group"><button class="row tap danger center-text" onclick={hapusSemua}>Hapus semua data di {PERANGKAT} ini</button></div>
    <div class="section-foot">Tindakan ini tidak bisa dibatalkan. Buat cadangan lebih dulu.</div>
  </div>
</div>

{#if baru}
  <Modal title="Kategori baru" onclose={() => (baru = null)}>
    {#snippet aksi()}<button class="nav-btn" style="font-weight:600" onclick={tambahKategori}>Tambah</button>{/snippet}
    <div class="section">
      <div class="group">
        <div class="row field"><label for="kb-n">Nama</label><input id="kb-n" bind:value={baru.nama} placeholder="Beli pakan ikan" /></div>
        <div class="row field"><label for="kb-a">Akun</label><Select id="kb-a" bind:value={baru.akun} options={akunOpts} /></div>
      </div>
      <div class="section-foot">Akun menentukan letak transaksi di laporan keuangan sesuai Kepmendesa.</div>
    </div>
    <div class="section">
      <div class="section-head">Ikon</div>
      <div class="ikon-grid">
        {#each PILIHAN_IKON as n (n)}
          <button class="ikon-btn" class:on={baru.ikon === n} onclick={() => baru && (baru.ikon = n)} aria-label={n}><Icon name={n} size={22} /></button>
        {/each}
      </div>
    </div>
    <button class="btn block" onclick={tambahKategori}>Tambah kategori</button>
  </Modal>
{/if}

{#if pilihKat}
  <Modal title={pilihKat.nama} onclose={() => (pilihKat = null)}>
    <div class="section">
      <div class="group">
        <div class="row"><span class="main">Jenis</span><span class="val">{pilihKat.arah === 'masuk' ? 'Uang masuk' : 'Uang keluar'}</span></div>
        <div class="row"><span class="main">Akun</span><span class="val">{pilihKat.akun === 'PENDAPATAN_UNIT' ? 'Pendapatan unit' : pilihKat.akun}</span></div>
        <div class="row"><span class="main">Bawaan aplikasi</span><span class="val">{pilihKat.bawaan ? 'Ya' : 'Tidak'}</span></div>
      </div>
    </div>
    <div class="section"><div class="group"><button class="row tap danger center-text" onclick={() => pilihKat && hapusKat(pilihKat)}>Hapus kategori</button></div></div>
  </Modal>
{/if}

<style>
  .ikon-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(48px, 1fr)); gap: 8px; }
  .ikon-btn { height: 48px; border: 0; border-radius: 12px; background: var(--bg-2); color: var(--label); display: flex; align-items: center; justify-content: center; cursor: pointer; }
  .ikon-btn.on { background: var(--accent); color: var(--on-accent); }
</style>
