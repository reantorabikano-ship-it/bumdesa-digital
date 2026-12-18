<script lang="ts">
  import { saatKembali } from '../lib/backbutton';
  import DateInput from '../components/DateInput.svelte';
  import { app, mutate, persist, toast, autoBackup } from '../../lib/data/store.svelte';
  import UnitManager from '../components/UnitManager.svelte';
  import RekeningManager from '../components/RekeningManager.svelte';
  import SaldoAwalForm from '../components/SaldoAwalForm.svelte';
  import AturanForm from '../components/AturanForm.svelte';
  import Icon from '../components/Icon.svelte';
  import IconBox from '../components/IconBox.svelte';
  import { hashPin } from '../pin';
  import { tglIndo } from '../../lib/engine/util';

  let step = $state(0);
  let sudahJalan = $state<boolean | null>(null);
  let pin = $state('');
  let pin2 = $state('');
  const p = app.data.profil;
  const langkah = ['', 'Profil BUM Desa', 'Mulai pembukuan', 'Unit usaha', 'Kas & rekening', 'Data awal', 'Aturan AD/ART', 'Keamanan'];
  const ket = [
    '',
    'Nama dan pengurus ini dicetak pada kop dan tanda tangan laporan.',
    'Tanggal pertama transaksi dicatat di aplikasi ini. Biasanya awal tahun buku.',
    'Tambahkan unit usaha yang dijalankan BUM Desa. Bisa dilewati dan ditambah kapan saja.',
    'Kas Tunai sudah tersedia. Tambahkan rekening bank bila ada.',
    'Apakah BUM Desa sudah berjalan sebelum memakai aplikasi ini?',
    'Persentase pembagian laba sesuai AD/ART. Bisa diisi nanti sebelum tutup buku.',
    'Pasang PIN agar data keuangan tidak dibuka orang lain. Opsional.',
  ];

  function lanjut() {
    if (step === 1 && !p.nama.trim()) return toast('Nama BUM Desa wajib diisi');
    persist();
    step++;
    window.scrollTo(0, 0);
  }
  $effect(() => { if (step > 0) return saatKembali(() => kembali()); });
  function kembali() {
    if (step === 5 && sudahJalan !== null) { sudahJalan = null; return; }
    step--;
    window.scrollTo(0, 0);
  }
  async function selesai() {
    if (pin && !/^\d{4,8}$/.test(pin)) return toast('PIN harus 4 sampai 8 angka');
    if (pin && pin !== pin2) return toast('Kedua PIN tidak sama');
    const h = pin ? await hashPin(pin) : undefined;
    mutate((d) => { d.pin = h; d.siap = true; }, ['Selesai pengaturan awal', app.data.profil.nama]);
    autoBackup(true);
  }
  const fitur = [
    { i: 'circle-plus', t: 'Catat transaksi harian', s: 'Cukup pilih kategori dan isi jumlah uang.' },
    { i: 'file-text', t: 'Laporan otomatis', s: 'Lima laporan resmi sesuai Kepmendesa PDTT 136/2022.' },
    { i: 'shield-check', t: 'Tanpa internet', s: 'Semua data tersimpan aman di HP ini.' },
  ];
</script>

{#if step === 0}
  <div class="welcome">
    <div class="w-in">
      <img src="./icon.png" alt="" width="84" height="84" />
      <h1 class="t-large" style="margin-top:22px">Selamat datang di<br />BUM Desa Digital</h1>
      <div class="fitur">
        {#each fitur as f (f.t)}
          <div class="f"><Icon name={f.i} size={30} stroke={1.6} class="accent" /><div><div class="t-head">{f.t}</div><div class="t-sub muted">{f.s}</div></div></div>
        {/each}
      </div>
    </div>
    <div class="w-foot"><button class="btn block" onclick={lanjut}>Mulai</button></div>
  </div>
{:else}
  <div class="page">
    <header class="navbar">
      <div class="navbar-in">
        <div class="navbar-left"><button class="nav-back" onclick={kembali}><Icon name="chevron-left" size={28} stroke={2.2} /><span>Kembali</span></button></div>
        <div class="navbar-title t-foot muted" style="font-weight:500">Langkah {step} dari {langkah.length - 1}</div>
        <div class="navbar-right">
          {#if step >= 3 && step !== 7}<button class="nav-btn" onclick={lanjut}>Lewati</button>{/if}
        </div>
      </div>
      <div class="prog"><div style="width:{(step / (langkah.length - 1)) * 100}%"></div></div>
    </header>

    <div class="w-head">
      <h1 class="t-large">{langkah[step]}</h1>
      <p class="t-sub muted" style="margin-top:6px;line-height:1.45">{ket[step]}</p>
    </div>

    {#if step === 1}
      <div class="section">
        <div class="group">
          <div class="row field"><label for="w-nama">Nama BUM Desa</label><input id="w-nama" bind:value={p.nama} placeholder="BUM Desa Maju Bersama" /></div>
          <div class="row field"><label for="w-desa">Desa</label><input id="w-desa" bind:value={p.desa} /></div>
          <div class="row field"><label for="w-kec">Kecamatan</label><input id="w-kec" bind:value={p.kecamatan} /></div>
          <div class="row field"><label for="w-kab">Kabupaten</label><input id="w-kab" bind:value={p.kabupaten} /></div>
          <div class="row field"><label for="w-al">Alamat kantor</label><input id="w-al" bind:value={p.alamat} /></div>
          <div class="row field"><label for="w-pd">No. Perdes</label><input id="w-pd" bind:value={p.nomorPerdes} placeholder="Opsional" /></div>
        </div>
      </div>
      <div class="section">
        <div class="section-head">Pengurus</div>
        <div class="group">
          <div class="row field"><label for="w-dir">Direktur</label><input id="w-dir" bind:value={p.direktur} /></div>
          <div class="row field"><label for="w-ben">Bendahara</label><input id="w-ben" bind:value={p.bendahara} /></div>
          <div class="row field"><label for="w-pen">Pengawas</label><input id="w-pen" bind:value={p.pengawas} /></div>
        </div>
      </div>
      <button class="btn block" onclick={lanjut}>Lanjut</button>
    {:else if step === 2}
      <div class="section">
        <div class="group"><div class="row field"><label for="w-mulai">Mulai tanggal</label><DateInput id="w-mulai" bind:value={app.data.mulaiPembukuan} /></div></div>
        <div class="section-foot">Transaksi sebelum {tglIndo(app.data.mulaiPembukuan)} tidak dicatat satu per satu. Posisinya diisi sekali sebagai saldo awal.</div>
      </div>
      <button class="btn block" onclick={lanjut}>Lanjut</button>
    {:else if step === 3}
      <UnitManager />
      <button class="btn block" onclick={lanjut}>Lanjut</button>
    {:else if step === 4}
      <RekeningManager />
      <button class="btn block" onclick={lanjut}>Lanjut</button>
    {:else if step === 5}
      {#if sudahJalan === null}
        <div class="section">
          <div class="group ic">
            <button class="row tap" onclick={() => { sudahJalan = false; }}><IconBox name="sprout" tone="green" size={36} /><div class="main"><div class="title">Baru berdiri</div><div class="sub wrap">Belum ada saldo. Modal dari desa dicatat sebagai transaksi.</div></div><Icon name="chevron-right" size={18} class="chev" /></button>
            <button class="row tap" onclick={() => { sudahJalan = true; }}><IconBox name="book-open" tone="blue" size={36} /><div class="main"><div class="title">Sudah berjalan</div><div class="sub wrap">Isi saldo kas, piutang, aset, utang, dan modal.</div></div><Icon name="chevron-right" size={18} class="chev" /></button>
          </div>
        </div>
      {:else if sudahJalan}
        <SaldoAwalForm onsaved={lanjut} />
      {:else}
        <div class="note ok" style="margin-bottom:20px"><Icon name="circle-check" size={18} /><span>Tidak perlu saldo awal. Penyertaan modal dari desa dicatat lewat Catat › Uang masuk › Penyertaan modal desa.</span></div>
        <button class="btn block" onclick={lanjut}>Lanjut</button>
      {/if}
    {:else if step === 6}
      <AturanForm onsaved={lanjut} />
    {:else}
      <div class="section">
        <div class="group">
          <div class="row field"><label for="w-pin">PIN</label><input id="w-pin" type="password" inputmode="numeric" maxlength="8" bind:value={pin} placeholder="4–8 angka" /></div>
          {#if pin}<div class="row field"><label for="w-pin2">Ulangi PIN</label><input id="w-pin2" type="password" inputmode="numeric" maxlength="8" bind:value={pin2} /></div>{/if}
        </div>
        <div class="section-foot">Kosongkan bila tidak ingin memakai PIN. Bisa diatur nanti di Pengaturan.</div>
      </div>
      <button class="btn block" onclick={selesai}>Selesai, mulai mencatat</button>
    {/if}
  </div>
{/if}

<style>
  .welcome { min-height: 100vh; display: flex; flex-direction: column; max-width: 520px; margin: 0 auto; padding: calc(56px + env(safe-area-inset-top)) 28px calc(24px + env(safe-area-inset-bottom)); }
  .w-in { flex: 1; display: flex; flex-direction: column; align-items: center; text-align: center; }
  .w-in img { border-radius: 20px; box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12); }
  .fitur { margin-top: 40px; text-align: left; display: flex; flex-direction: column; gap: 26px; }
  .f { display: flex; gap: 16px; align-items: flex-start; }
  .f > div { flex: 1; }
  .w-foot { padding-top: 24px; }
  .w-head { padding: 8px 4px 22px; }
  .prog { height: 2px; background: var(--fill); margin: 0 8px; border-radius: 1px; overflow: hidden; }
  .prog div { height: 100%; background: var(--accent); transition: width 0.3s var(--ease); }
</style>
