<script lang="ts">
  import { app, mutate, toast } from '../../lib/data/store.svelte';
  import { bukaBulan, bulanBelumDitutup, opnameBelumDiisi, tutupBulan, tutupBuku, aturanBerlaku, hitungBagiHasil } from '../../lib/engine/closing';
  import { netByAccount } from '../../lib/engine/ledger';
  import { addMonths, endOfMonth, namaBulan, rupiah, today, ym } from '../../lib/engine/util';
  import { uid } from '../../lib/engine/util';
  import TopBar from '../components/TopBar.svelte';
  import RpInput from '../components/RpInput.svelte';
  import { hashPin } from '../pin';

  const d = $derived(app.data);
  const bulanBerikut = $derived.by(() => {
    let m = ym(d.mulaiPembukuan);
    while (d.bulanDitutup.includes(m)) m = addMonths(m, 1);
    return m;
  });
  const eom = $derived(endOfMonth(bulanBerikut));
  const bisaTutup = $derived(eom <= endOfMonth(ym(today())));
  const labelBulan = (m: string) => `${namaBulan(Number(m.slice(5)))} ${m.slice(0, 4)}`;

  const unitOpname = $derived(d.unit.filter((u) => u.aktif && u.modeStok === 'opname' && (u.sifat === 'dagang' || u.sifat === 'produksi')));
  const akunStok = (sifat: string) => (sifat === 'produksi' ? [['1.1.05.02', 'Bahan baku'], ['1.1.05.04', 'Barang jadi']] : [['1.1.05.01', 'Barang dagangan']]);
  let nilai = $state<Record<string, number>>({});
  $effect(() => {
    for (const u of unitOpname) for (const [akun] of akunStok(u.sifat)) {
      const k = u.id + '|' + akun;
      if (nilai[k] === undefined) nilai[k] = d.stokOpname.find((s) => s.unitId === u.id && s.akun === akun && s.tanggal === eom)?.nilai ?? 0;
    }
  });
  const buku = (unitId: string, akun: string) => netByAccount(d, { to: eom, scope: unitId }).get(akun) ?? 0;

  const aturan = $derived(aturanBerlaku(d, eom));
  const tahun = $derived(Number(bulanBerikut.slice(0, 4)) - (bulanBerikut.endsWith('-01') && d.bulanDitutup.includes(`${Number(bulanBerikut.slice(0, 4)) - 1}-12`) ? 1 : 0));
  const tahunSiapTutup = $derived.by(() => {
    const ys = new Set(d.bulanDitutup.filter((m) => m.endsWith('-12')).map((m) => Number(m.slice(0, 4))));
    return [...ys].filter((y) => !d.tahunDitutup.includes(y) && !bulanBelumDitutup(d, y).length);
  });

  function simpanOpname() {
    mutate((dd) => {
      for (const u of unitOpname) for (const [akun] of akunStok(u.sifat)) {
        const k = u.id + '|' + akun;
        dd.stokOpname = dd.stokOpname.filter((s) => !(s.unitId === u.id && s.akun === akun && s.tanggal === eom));
        dd.stokOpname.push({ id: uid(), unitId: u.id, akun, tanggal: eom, nilai: nilai[k] ?? 0 });
      }
    }, ['Stok opname', eom]);
  }

  function tutup() {
    try {
      simpanOpname();
      let hasil: ReturnType<typeof tutupBulan> | undefined;
      mutate((dd) => { hasil = tutupBulan(dd, bulanBerikut); }, ['Tutup bulan', bulanBerikut]);
      toast(`${labelBulan(bulanBerikut)} ditutup. ${hasil?.dibuat.length ?? 0} jurnal penyesuaian dibuat.`);
    } catch (e) {
      toast((e as Error).message);
    }
  }
  function tutupTahun(y: number) {
    if (!confirm(`Tutup buku tahun ${y}? Pendapatan dan beban akan dipindah ke saldo laba.`)) return;
    try {
      mutate((dd) => { tutupBuku(dd, y); }, ['Tutup buku', String(y)]);
      toast('Tutup buku ' + y + ' selesai');
    } catch (e) { toast((e as Error).message); }
  }
  async function buka(m: string) {
    if (d.pin) {
      const p = prompt('Masukkan PIN untuk membuka kunci');
      if (!p || (await hashPin(p)) !== d.pin) return toast('PIN salah');
    } else if (!confirm(`Buka kunci mulai ${labelBulan(m)}? Jurnal otomatis bulan tersebut dan sesudahnya akan dihapus dan dibuat ulang saat ditutup kembali.`)) return;
    mutate((dd) => bukaBulan(dd, m), ['Buka kunci periode', m]);
    toast('Kunci dibuka mulai ' + labelBulan(m));
  }
  void tahun;
</script>

<div class="page">
  <TopBar title="Akhir periode" />

  <div class="card">
    <h2>Tutup bulan {labelBulan(bulanBerikut)}</h2>
    {#if !bisaTutup}
      <div class="notice">Bulan ini belum berakhir. Tutup bulan bisa dilakukan mulai {endOfMonth(bulanBerikut)}.</div>
    {/if}
    <p class="muted">Aplikasi akan membuat otomatis: penyusutan aset, harga pokok penjualan dari stok opname, penyisihan piutang tak tertagih{aturan && aturan.frekuensi !== 'tahunan' ? ', dan bagi hasil sesuai AD/ART' : ''}. Setelah itu transaksi bulan ini dikunci.</p>

    {#if unitOpname.length}
      <h3>Stok opname per {endOfMonth(bulanBerikut)}</h3>
      <p class="muted small">Hitung barang yang tersisa, kalikan harga beli, lalu isi totalnya.</p>
      {#each unitOpname as u (u.id)}
        {#each akunStok(u.sifat) as [akun, lbl] (akun)}
          <label class="field"><span>{u.nama} — {lbl} (di buku: {rupiah(buku(u.id, akun))})</span><RpInput bind:value={nilai[u.id + '|' + akun]} /></label>
        {/each}
      {/each}
    {/if}

    {#if aturan}
      {@const per = aturan.frekuensi === 'bulanan' || (aturan.frekuensi === 'semester' && ['06', '12'].includes(bulanBerikut.slice(5))) || (aturan.frekuensi === 'tahunan' && bulanBerikut.endsWith('-12'))}
      {#if per}
        {@const from = aturan.frekuensi === 'bulanan' ? `${bulanBerikut}-01` : aturan.frekuensi === 'semester' ? `${bulanBerikut.slice(0, 4)}-${bulanBerikut.endsWith('06') ? '01' : '07'}-01` : `${bulanBerikut.slice(0, 4)}-01-01`}
        {@const sim = hitungBagiHasil(d, from < d.mulaiPembukuan ? d.mulaiPembukuan : from, eom, aturan)}
        <h3>Simulasi pembagian hasil usaha</h3>
        <p class="muted small">Laba sebelum bagi hasil {rupiah(sim.laba)}; dasar pembagian {rupiah(sim.dasar)} (AD/ART {aturan.nomorDokumen}).</p>
        <table class="rpt"><tbody>{#each sim.pos as p, i (i)}<tr><td>{p.nama} ({p.persen}%)</td><td class="num">{rupiah(p.jumlah)}</td></tr>{/each}</tbody></table>
        <p class="muted small">Angka akhir dihitung ulang setelah penyesuaian bulan ini dibuat.</p>
      {/if}
    {/if}

    {#if opnameBelumDiisi(d, bulanBerikut).length && !unitOpname.length}<div class="notice">Stok opname belum lengkap.</div>{/if}
    <button class="block" disabled={!bisaTutup} onclick={tutup}>Tutup bulan {labelBulan(bulanBerikut)}</button>
  </div>

  {#each tahunSiapTutup as y (y)}
    <div class="card">
      <h2>Tutup buku tahun {y}</h2>
      <p class="muted">Semua bulan tahun {y} sudah ditutup. Tutup buku memindahkan laba/rugi ke saldo laba dan menjadi saldo awal tahun berikutnya.</p>
      <button class="block" onclick={() => tutupTahun(y)}>Tutup buku {y}</button>
    </div>
  {/each}

  {#if d.bulanDitutup.length}
    <div class="card">
      <h3>Periode yang sudah ditutup</h3>
      <ul class="list">
        {#each [...d.bulanDitutup].reverse().slice(0, 24) as m (m)}
          <li><span class="grow">{labelBulan(m)} {d.tahunDitutup.includes(Number(m.slice(0, 4))) && m.endsWith('-12') ? '· tutup buku ✓' : ''}</span><button class="ghost" onclick={() => buka(m)}>Buka kunci</button></li>
        {/each}
      </ul>
    </div>
  {/if}
</div>
