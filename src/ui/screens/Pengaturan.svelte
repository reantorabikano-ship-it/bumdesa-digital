<script lang="ts">
  import { app, mutate, persist, toast } from '../../lib/data/store.svelte';
  import { accountIndex } from '../../lib/engine/ledger';
  import { uid } from '../../lib/engine/util';
  import TopBar from '../components/TopBar.svelte';
  import { push } from '../nav.svelte';
  import { hashPin } from '../pin';
  import { clearAll } from '../../lib/data/db';
  import { dataKosong } from '../../lib/engine/setup';

  const p = app.data.profil;
  const idx = accountIndex(app.data);
  const akunDetail = [...idx.values()].filter((a) => !a.header && /^[4-7]\.|^1\.1\.0[5-7]\./.test(a.code));
  let kat = $state({ nama: '', arah: 'keluar' as 'masuk' | 'keluar', akun: '6.1.99.99', ikon: '🏷️' });
  let pinBaru = $state('');

  function tambahKategori() {
    if (!kat.nama.trim()) return toast('Isi nama kategori');
    mutate((d) => { d.kategori.push({ id: uid(), nama: kat.nama.trim(), arah: kat.arah, akun: kat.akun, ikon: kat.ikon || '🏷️', aktif: true }); }, ['Tambah kategori', kat.nama]);
    kat.nama = '';
  }
  async function simpanPin() {
    if (pinBaru && !/^\d{4,8}$/.test(pinBaru)) return toast('PIN 4–8 angka');
    const h = pinBaru ? await hashPin(pinBaru) : undefined;
    mutate((d) => { d.pin = h; }, ['Ubah PIN', h ? 'dipasang' : 'dihapus']);
    pinBaru = '';
    toast(h ? 'PIN disimpan' : 'PIN dihapus');
  }
  async function hapusSemua() {
    if (prompt('Ketik HAPUS untuk menghapus semua data di HP ini') !== 'HAPUS') return;
    await clearAll();
    app.data = dataKosong();
    toast('Semua data dihapus');
  }
</script>

<div class="page">
  <TopBar title="Pengaturan" />

  <div class="card">
    <h3>Profil BUM Desa</h3>
    <div class="grid-auto">
      <label class="field"><span>Nama</span><input bind:value={p.nama} onchange={persist} /></label>
      <label class="field"><span>Alamat</span><input bind:value={p.alamat} onchange={persist} /></label>
      <label class="field"><span>Desa</span><input bind:value={p.desa} onchange={persist} /></label>
      <label class="field"><span>Kecamatan</span><input bind:value={p.kecamatan} onchange={persist} /></label>
      <label class="field"><span>Kabupaten</span><input bind:value={p.kabupaten} onchange={persist} /></label>
      <label class="field"><span>Nomor Perdes pendirian</span><input bind:value={p.nomorPerdes} onchange={persist} /></label>
      <label class="field"><span>Direktur</span><input bind:value={p.direktur} onchange={persist} /></label>
      <label class="field"><span>Bendahara</span><input bind:value={p.bendahara} onchange={persist} /></label>
      <label class="field"><span>Pengawas</span><input bind:value={p.pengawas} onchange={persist} /></label>
    </div>
    <label class="field"><span>Kebijakan akuntansi tambahan (untuk CaLK)</span><textarea rows="3" bind:value={p.kebijakanTambahan} onchange={persist}></textarea></label>
    <label class="field"><span>Pengungkapan lain (untuk CaLK)</span><textarea rows="3" bind:value={p.pengungkapanLain} onchange={persist}></textarea></label>
  </div>

  <div class="card">
    <h3>Struktur</h3>
    <ul class="list">
      <li onclick={() => push('unit')} role="button" tabindex="0" onkeydown={() => {}}><span>🏪</span><span class="grow">Unit usaha</span>›</li>
      <li onclick={() => push('rekening')} role="button" tabindex="0" onkeydown={() => {}}><span>🏦</span><span class="grow">Kas & rekening bank</span>›</li>
      <li onclick={() => push('aturan')} role="button" tabindex="0" onkeydown={() => {}}><span>📜</span><span class="grow">Aturan AD/ART (pembagian laba)</span>›</li>
      <li onclick={() => push('saldo-awal')} role="button" tabindex="0" onkeydown={() => {}}><span>📚</span><span class="grow">Saldo awal</span>›</li>
    </ul>
  </div>

  <div class="card">
    <h3>Kategori transaksi</h3>
    <ul class="list">
      {#each app.data.kategori as k (k.id)}
        <li style={k.aktif ? '' : 'opacity:.5'}><span>{k.ikon}</span><div class="grow"><div class="title">{k.nama}</div><div class="muted small">{k.arah} · {k.akun === 'PENDAPATAN_UNIT' ? 'akun pendapatan unit' : k.akun + ' ' + (idx.get(k.akun)?.name ?? '')}</div></div>
          <button class="ghost" onclick={() => mutate((d) => { const x = d.kategori.find((y) => y.id === k.id); if (x) x.aktif = !x.aktif; })}>{k.aktif ? 'Sembunyikan' : 'Tampilkan'}</button></li>
      {/each}
    </ul>
    <h3 style="margin-top:12px">Tambah kategori sendiri</h3>
    <div class="grid-auto">
      <label class="field"><span>Nama</span><input bind:value={kat.nama} placeholder="Contoh: Beli pakan ikan" /></label>
      <label class="field"><span>Jenis</span><select bind:value={kat.arah}><option value="keluar">Uang keluar</option><option value="masuk">Uang masuk</option></select></label>
      <label class="field"><span>Masuk ke akun (Kepmendesa)</span><select bind:value={kat.akun}>{#each akunDetail as a (a.code)}<option value={a.code}>{a.code} {a.name}</option>{/each}</select></label>
      <label class="field"><span>Ikon (emoji)</span><input bind:value={kat.ikon} maxlength="4" /></label>
    </div>
    <button class="block" onclick={tambahKategori}>+ Tambah kategori</button>
  </div>

  <div class="card">
    <h3>Kualitas piutang & tarif penyisihan (SK Direktur)</h3>
    <div class="grid-auto">
      <label class="field"><span>Lancar s.d. (hari lewat jatuh tempo)</span><input type="number" bind:value={app.data.tarifPiutang.lancarHari} onchange={persist} /></label>
      <label class="field"><span>Kurang lancar s.d.</span><input type="number" bind:value={app.data.tarifPiutang.kurangLancarHari} onchange={persist} /></label>
      <label class="field"><span>Diragukan s.d.</span><input type="number" bind:value={app.data.tarifPiutang.diragukanHari} onchange={persist} /></label>
    </div>
    <div class="grid-auto">
      {#each ['Lancar', 'Kurang lancar', 'Diragukan', 'Macet'] as l, i (l)}
        <label class="field"><span>{l} (%)</span><input type="number" step="0.1" bind:value={app.data.tarifPiutang.persen[i]} onchange={persist} /></label>
      {/each}
    </div>
  </div>

  <div class="card">
    <h3>Keamanan</h3>
    <label class="field"><span>PIN baru (kosongkan untuk menghapus PIN)</span><input type="password" inputmode="numeric" maxlength="8" bind:value={pinBaru} /></label>
    <button class="block" onclick={simpanPin}>Simpan PIN</button>
  </div>

  <div class="card">
    <h3>Zona berbahaya</h3>
    <button class="danger block" onclick={hapusSemua}>Hapus semua data di HP ini</button>
  </div>
</div>
