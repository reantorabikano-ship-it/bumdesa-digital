<script lang="ts">
  import { app, mutate, persist, toast, autoBackup } from '../../lib/data/store.svelte';
  import UnitManager from '../components/UnitManager.svelte';
  import RekeningManager from '../components/RekeningManager.svelte';
  import SaldoAwalForm from '../components/SaldoAwalForm.svelte';
  import AturanForm from '../components/AturanForm.svelte';
  import { hashPin } from '../pin';

  let step = $state(0);
  let sudahJalan = $state<boolean | null>(null);
  let pin = $state('');
  const p = app.data.profil;
  const langkah = ['Selamat datang', 'Profil BUM Desa', 'Mulai pembukuan', 'Unit usaha', 'Tempat uang', 'Data awal', 'Aturan AD/ART', 'Keamanan'];

  function lanjut() {
    if (step === 1 && !p.nama.trim()) return toast('Nama BUM Desa wajib diisi');
    persist();
    step++;
    window.scrollTo(0, 0);
  }
  async function selesai() {
    if (pin && !/^\d{4,8}$/.test(pin)) return toast('PIN 4–8 angka');
    const h = pin ? await hashPin(pin) : undefined;
    mutate((d) => { d.pin = h; d.siap = true; }, ['Selesai pengaturan awal', d0()]);
    autoBackup(true);
  }
  const d0 = () => app.data.profil.nama;
</script>

<div class="page" style="max-width:760px">
  <div class="muted small">Langkah {step + 1} dari {langkah.length}</div>
  <h1>{langkah[step]}</h1>
  <div style="height:6px;background:var(--garis);border-radius:3px;margin:8px 0 16px"><div style="height:6px;border-radius:3px;background:var(--hijau);width:{((step + 1) / langkah.length) * 100}%"></div></div>

  {#if step === 0}
    <div class="card hero">
      <div style="font-size:2.4rem">📒</div>
      <h2>BUM Desa Digital</h2>
      <p>Catat uang masuk dan keluar setiap hari. Laporan keuangan lengkap sesuai Kepmendesa PDTT No. 136 Tahun 2022 dibuat otomatis.</p>
      <p class="muted">Semua data tersimpan di HP ini. Aplikasi berjalan tanpa internet.</p>
    </div>
    <button class="block" onclick={lanjut}>Mulai pengaturan</button>
  {:else if step === 1}
    <div class="card">
      <label class="field"><span>Nama BUM Desa *</span><input bind:value={p.nama} placeholder="BUM Desa ..." /></label>
      <div class="grid-auto">
        <label class="field"><span>Desa</span><input bind:value={p.desa} /></label>
        <label class="field"><span>Kecamatan</span><input bind:value={p.kecamatan} /></label>
        <label class="field"><span>Kabupaten</span><input bind:value={p.kabupaten} /></label>
        <label class="field"><span>Alamat kantor</span><input bind:value={p.alamat} /></label>
        <label class="field"><span>Nomor Perdes pendirian</span><input bind:value={p.nomorPerdes} /></label>
        <label class="field"><span>Nama direktur</span><input bind:value={p.direktur} /></label>
        <label class="field"><span>Nama bendahara</span><input bind:value={p.bendahara} /></label>
        <label class="field"><span>Nama pengawas</span><input bind:value={p.pengawas} /></label>
      </div>
    </div>
    <button class="block" onclick={lanjut}>Lanjut</button>
  {:else if step === 2}
    <div class="card">
      <p>Sejak tanggal berapa pembukuan di aplikasi ini dimulai? Biasanya awal tahun buku (1 Januari).</p>
      <label class="field"><span>Mulai pembukuan</span><input type="date" bind:value={app.data.mulaiPembukuan} /></label>
    </div>
    <button class="block" onclick={lanjut}>Lanjut</button>
  {:else if step === 3}
    <UnitManager />
    <button class="block" style="margin-top:16px" onclick={lanjut}>Lanjut</button>
  {:else if step === 4}
    <RekeningManager />
    <button class="block" onclick={lanjut}>Lanjut</button>
  {:else if step === 5}
    {#if sudahJalan === null}
      <div class="grid-2">
        <button class="tile" onclick={() => { sudahJalan = false; }}><span class="ico">🌱</span>BUM Desa baru berdiri<br /><span class="muted small">belum ada saldo</span></button>
        <button class="tile" onclick={() => { sudahJalan = true; }}><span class="ico">📚</span>Sudah berjalan<br /><span class="muted small">isi neraca awal</span></button>
      </div>
    {:else if sudahJalan}
      <SaldoAwalForm onsaved={lanjut} />
      <button class="ghost block" style="margin-top:8px" onclick={lanjut}>Isi nanti (menu Lainnya → Saldo Awal)</button>
    {:else}
      <div class="notice ok">Tidak ada saldo awal. Penyertaan modal dari desa dicatat lewat Catat → Uang Masuk → "Penyertaan modal desa".</div>
      <button class="block" onclick={lanjut}>Lanjut</button>
    {/if}
  {:else if step === 6}
    <AturanForm onsaved={lanjut} />
    <button class="ghost block" style="margin-top:8px" onclick={lanjut}>Isi nanti (sebelum tutup buku)</button>
  {:else}
    <div class="card">
      <p>Pasang PIN agar data keuangan tidak dibuka orang lain (opsional).</p>
      <label class="field"><span>PIN (4–8 angka)</span><input type="password" inputmode="numeric" maxlength="8" bind:value={pin} /></label>
    </div>
    <button class="block" onclick={selesai}>Selesai, mulai mencatat</button>
  {/if}

  {#if step > 0}<button class="ghost block" style="margin-top:12px" onclick={() => step--}>Kembali</button>{/if}
</div>
