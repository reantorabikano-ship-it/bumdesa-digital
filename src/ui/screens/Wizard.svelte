<script lang="ts">
  import { saatKembali } from '../lib/backbutton';
  import DateInput from '../components/DateInput.svelte';
  import { app, mutate, persist, toast, autoBackup } from '../../lib/data/store.svelte';
  import { PERANGKAT } from '../../lib/data/desktop';
  import UnitManager from '../components/UnitManager.svelte';
  import RekeningManager from '../components/RekeningManager.svelte';
  import SaldoAwalForm from '../components/SaldoAwalForm.svelte';
  import AturanForm from '../components/AturanForm.svelte';
  import Icon from '../components/Icon.svelte';
  import IconBox from '../components/IconBox.svelte';
  import { hashPin } from '../pin';
  import { tglIndo } from '../../lib/engine/util';
  import Impor from './Impor.svelte';

  let step = $state(0);
  let tanyaCara = $state(false);
  let excel = $state(false);
  let sudahJalan = $state<boolean | null>(null);
  let pin = $state('');
  let pin2 = $state('');
  const p = app.data.profil;
  const langkah = ['', '', 'Lengkapi profil', 'Mulai pembukuan', 'Unit usaha', 'Kas & rekening', 'Data awal', 'Aturan AD/ART', 'Keamanan'];
  const ket = [
    '',
    '',
    'Dicetak pada kop dan tanda tangan laporan. Boleh dilewati dan dilengkapi nanti di Pengaturan.',
    'Tanggal pertama transaksi dicatat di aplikasi ini. Biasanya awal tahun buku.',
    'Tambahkan unit usaha yang dijalankan BUM Desa. Bisa dilewati dan ditambah kapan saja.',
    'Kas Tunai sudah tersedia. Tambahkan rekening bank bila ada.',
    'Apakah BUM Desa sudah berjalan sebelum memakai aplikasi ini?',
    'Persentase pembagian laba sesuai AD/ART. Bisa diisi nanti sebelum tutup buku.',
    'Pasang PIN agar data keuangan tidak dibuka orang lain. Opsional.',
  ];

  function lanjut() {
    if (step === 1 && !p.nama.trim()) return toast('Isi dulu nama BUM Desa');
    persist();
    if (step === 1 && !tanyaCara) { tanyaCara = true; window.scrollTo(0, 0); return; }
    tanyaCara = false;
    step++;
    window.scrollTo(0, 0);
  }
  $effect(() => { if (step > 0) return saatKembali(() => kembali()); });
  function kembali() {
    if (excel) { excel = false; return; }
    if (tanyaCara) { tanyaCara = false; return; }
    if (step === 2) { tanyaCara = true; step = 1; return; }
    if (step === 6 && sudahJalan !== null) { sudahJalan = null; return; }
    step--;
    window.scrollTo(0, 0);
  }
  async function selesai() {
    if (pin && !/^\d{4,8}$/.test(pin)) return toast('PIN harus 4 sampai 8 angka');
    if (pin && pin !== pin2) return toast('Kedua PIN tidak sama');
    const h = pin ? await hashPin(pin) : undefined;
    mutate((d) => { d.pin = h; d.pinPanjang = pin ? pin.length : undefined; d.siap = true; }, ['Selesai pengaturan awal', app.data.profil.nama]);
    autoBackup(true);
  }
  const slide = [
    { i: 'pen-line', tone: 'green', t: 'Catat semudah menulis di buku', s: 'Pilih jenis transaksi, ketik jumlahnya, selesai. Jurnalnya dibuat otomatis.' },
    { i: 'file-text', tone: 'blue', t: 'Laporan resmi tanpa hitung manual', s: 'Laba rugi, posisi keuangan, arus kas, perubahan ekuitas, dan CaLK sesuai Kepmendesa PDTT 136/2022.' },
    { i: 'shield-check', tone: 'indigo', t: 'Data aman di ' + PERANGKAT + ' ini', s: 'Tanpa internet dan tanpa akun. Punya catatan lama di Excel? Bisa dipindahkan sekaligus.' },
  ] as const;
  let geser = $state<HTMLDivElement>();
  let hal = $state(0);
  const keHal = (i: number) => geser?.scrollTo({ left: i * geser.clientWidth, behavior: 'smooth' });
  let namaEl = $state<HTMLInputElement>();
  $effect(() => { if (step === 1) setTimeout(() => namaEl?.focus(), 350); });
</script>

{#if step === 0}
  <div class="intro">
    <div class="intro-top"><span class="brand-kecil"><img src="./icon.png" alt="" width="24" height="24" />BUM Desa Digital</span><button class="nav-btn" onclick={lanjut}>Lewati</button></div>
    <div class="slides" bind:this={geser} onscroll={() => geser && (hal = Math.round(geser.scrollLeft / geser.clientWidth))}>
      {#each slide as sl, i (i)}
        <div class="slide">
          <div class="art t-{sl.tone}"><Icon name={sl.i} size={56} stroke={1.6} /></div>
          <h1 class="t-title">{sl.t}</h1>
          <p class="muted">{sl.s}</p>
        </div>
      {/each}
    </div>
    <div class="dots">{#each slide as _, i (i)}<button class="dot" class:on={hal === i} aria-label="Halaman {i + 1}" onclick={() => keHal(i)}></button>{/each}</div>
    <div class="intro-foot">
      <button class="btn block" onclick={() => (hal < slide.length - 1 ? keHal(hal + 1) : lanjut())}>{hal < slide.length - 1 ? 'Lanjut' : 'Mulai'}</button>
    </div>
  </div>
{:else if excel}
  <Impor onback={kembali} onSelesai={() => { excel = false; tanyaCara = false; step = 8; window.scrollTo(0, 0); }} />
{:else if step === 1 && tanyaCara}
  <div class="nama">
    <div class="intro-top"><button class="nav-back" onclick={kembali} aria-label="Kembali"><Icon name="chevron-left" size={28} stroke={2.2} /></button></div>
    <div class="nama-in">
      <h1 class="t-title">Lengkapi data {p.nama.trim()}</h1>
      <p class="muted" style="margin-top:8px">Profil, unit usaha, kas, saldo awal, dan catatan lama. Pilih cara yang paling nyaman.</p>
      <div class="cara">
        <button class="cara-btn" id="w-cara-langkah" onclick={lanjut}>
          <IconBox name="list-checks" tone="blue" />
          <div class="main"><div class="title">Isi langkah demi langkah</div><div class="sub">Dipandu di aplikasi. Bisa dilewati dan dilengkapi nanti.</div></div>
          <Icon name="chevron-right" size={18} class="chev" />
        </button>
        <button class="cara-btn" id="w-cara-excel" onclick={() => { excel = true; window.scrollTo(0, 0); }}>
          <IconBox name="file-spreadsheet" tone="green" />
          <div class="main"><div class="title">Isi lewat Excel</div><div class="sub">Unduh template, isi di laptop atau HP, lalu impor sekaligus. Cocok bila sudah punya catatan lama.</div></div>
          <Icon name="chevron-right" size={18} class="chev" />
        </button>
      </div>
    </div>
  </div>
{:else if step === 1}
  <div class="nama">
    <div class="intro-top"><button class="nav-back" onclick={kembali} aria-label="Kembali"><Icon name="chevron-left" size={28} stroke={2.2} /></button></div>
    <div class="nama-in">
      <img src="./icon.png" alt="" width="64" height="64" class="logo" />
      <h1 class="t-title" style="margin-top:20px">Apa nama BUM Desa Anda?</h1>
      <p class="muted" style="margin-top:8px">Hanya ini yang perlu diisi sekarang. Hal lain bisa dilengkapi sambil jalan.</p>
      <input bind:this={namaEl} id="w-nama" class="nama-input" bind:value={p.nama} placeholder="BUM Desa …" autocomplete="off" enterkeyhint="next" onkeydown={(e) => e.key === 'Enter' && lanjut()} />
    </div>
    <div class="intro-foot"><button class="btn block" onclick={lanjut} disabled={!p.nama.trim()}>Lanjut</button></div>
  </div>
{:else}
  <div class="page">
    <header class="navbar">
      <div class="navbar-in">
        <div class="navbar-left"><button class="nav-back" onclick={kembali}><Icon name="chevron-left" size={28} stroke={2.2} /><span>Kembali</span></button></div>
        <div class="navbar-title"></div>
        <div class="navbar-right">
          {#if step !== 3 && step !== 8}<button class="nav-btn" onclick={lanjut}>Lewati</button>{/if}
        </div>
      </div>
      <div class="prog"><div style="width:{((step - 1) / (langkah.length - 2)) * 100}%"></div></div>
    </header>

    <div class="w-head">
      <h1 class="t-large">{langkah[step]}</h1>
      <p class="t-sub muted" style="margin-top:6px;line-height:1.45">{ket[step]}</p>
    </div>

    {#if step === 2}
      <div class="section">
        <div class="group">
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
    {:else if step === 3}
      <div class="section">
        <div class="group"><div class="row field"><label for="w-mulai">Mulai tanggal</label><DateInput id="w-mulai" bind:value={app.data.mulaiPembukuan} /></div></div>
        <div class="section-foot">Transaksi sebelum {tglIndo(app.data.mulaiPembukuan)} tidak dicatat satu per satu. Posisinya diisi sekali sebagai saldo awal.</div>
      </div>
      <button class="btn block" onclick={lanjut}>Lanjut</button>
    {:else if step === 4}
      <UnitManager />
      <button class="btn block" onclick={lanjut}>Lanjut</button>
    {:else if step === 5}
      <RekeningManager />
      <button class="btn block" onclick={lanjut}>Lanjut</button>
    {:else if step === 6}
      {#if sudahJalan === null}
        <div class="section">
          <div class="group ic">
            <button class="row tap" onclick={() => { sudahJalan = false; }}><IconBox name="sprout" tone="green" size={36} /><div class="main"><div class="title">Baru berdiri</div><div class="sub wrap">Belum ada saldo. Modal dari desa dicatat sebagai transaksi.</div></div><Icon name="chevron-right" size={18} class="chev" /></button>
            <button class="row tap" onclick={() => { sudahJalan = true; }}><IconBox name="book-open" tone="blue" size={36} /><div class="main"><div class="title">Sudah berjalan</div><div class="sub wrap">Isi saldo kas, piutang, aset, utang, dan modal.</div></div><Icon name="chevron-right" size={18} class="chev" /></button>
          </div>
          <div class="section-foot">Punya pembukuan lama di Excel? Lewati langkah ini, lalu buka Lainnya › Impor dari Excel untuk memindahkan saldo awal dan transaksi sekaligus.</div>
        </div>
      {:else if sudahJalan}
        <SaldoAwalForm onsaved={lanjut} />
      {:else}
        <div class="note ok" style="margin-bottom:20px"><Icon name="circle-check" size={18} /><span>Tidak perlu saldo awal. Penyertaan modal dari desa dicatat lewat Catat › Uang masuk › Penyertaan modal desa.</span></div>
        <button class="btn block" onclick={lanjut}>Lanjut</button>
      {/if}
    {:else if step === 7}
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
  .intro, .nama { min-height: 100vh; min-height: 100dvh; display: flex; flex-direction: column; max-width: 560px; margin: 0 auto; padding: calc(8px + var(--sa-top)) 0 calc(20px + var(--sa-bottom)); }
  .intro-top { height: 48px; display: flex; align-items: center; justify-content: flex-end; padding: 0 12px; }
  .nama .intro-top { justify-content: flex-start; }
  .intro .intro-top { justify-content: space-between; padding-left: 20px; }
  .brand-kecil { display: inline-flex; align-items: center; gap: 8px; font-weight: 600; font-size: 15px; letter-spacing: -0.01em; }
  .brand-kecil img { border-radius: 6px; }
  .slides { flex: 1; display: flex; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none; }
  .slides::-webkit-scrollbar { display: none; }
  .slide { flex: 0 0 100%; scroll-snap-align: center; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 0 36px 24px; }
  .slide h1 { margin: 34px 0 0; max-width: 340px; font-size: 28px; line-height: 1.15; letter-spacing: -0.03em; }
  .slide p { margin: 12px 0 0; max-width: 340px; font-size: 17px; line-height: 1.45; }
  .logo { border-radius: 16px; box-shadow: 0 6px 18px rgba(0, 0, 0, 0.12); margin-bottom: 28px; }
  .art { width: 132px; height: 132px; border-radius: 34px; display: grid; place-items: center; color: #fff; box-shadow: 0 14px 34px -10px currentColor; }
  .art.t-green { background: linear-gradient(160deg, #34c759, #1f9e45); color: #fff; }
  .art.t-blue { background: linear-gradient(160deg, #3d9bff, #0a6fe0); color: #fff; }
  .art.t-indigo { background: linear-gradient(160deg, #7a78ff, #4f4cd6); color: #fff; }
  .dots { display: flex; justify-content: center; gap: 8px; padding: 6px 0 22px; }
  .dot { width: 8px; height: 8px; border-radius: 4px; border: 0; padding: 0; background: var(--fill); transition: width 0.25s var(--ease), background 0.25s; cursor: pointer; }
  .dot.on { width: 22px; background: var(--accent); }
  .intro-foot { padding: 0 24px; }
  .nama-in { flex: 1; display: flex; flex-direction: column; align-items: center; text-align: center; padding: 24px 28px; }
  .nama-in p { max-width: 340px; line-height: 1.45; }
  .nama-input {
    margin-top: 34px; width: 100%; max-width: 420px; border: 0; border-bottom: 2px solid var(--sep); background: transparent; color: var(--label);
    font: inherit; font-size: 24px; font-weight: 600; letter-spacing: -0.02em; text-align: center; padding: 10px 4px; outline: none; border-radius: 0;
  }
  .nama-input:focus { border-bottom-color: var(--accent); }
  .nama-input::placeholder { color: var(--label-3); font-weight: 500; }
  .w-head { padding: 8px 4px 22px; }
  .cara { margin-top: 30px; width: 100%; max-width: 460px; display: flex; flex-direction: column; gap: 12px; text-align: left; }
  .cara-btn { text-align: left; display: flex; align-items: center; gap: 14px; width: 100%; padding: 16px; border: 0; border-radius: var(--r); background: var(--bg-2); color: var(--label); font: inherit; cursor: pointer; box-shadow: var(--shadow-1); }
  .cara-btn:active { background: var(--fill); }
  .cara-btn :global(.chev) { color: var(--label-3); flex: none; }
  .cara-btn .main { flex: 1; min-width: 0; }
  .cara-btn .title { font-weight: 600; font-size: 17px; letter-spacing: -0.01em; }
  .cara-btn .sub { margin-top: 3px; font-size: 14px; line-height: 1.4; color: var(--label-2); }
  .prog { height: 2px; background: var(--fill); margin: 0 8px; border-radius: 1px; overflow: hidden; }
  .prog div { height: 100%; background: var(--accent); transition: width 0.3s var(--ease); }
</style>
