<script lang="ts">
  import { app, mutate, toast } from '../../lib/data/store.svelte';
  import { bukaBulan, bulanBelumDitutup, opnameBelumDiisi, tutupBulan, tutupBuku, aturanBerlaku, hitungBagiHasil } from '../../lib/engine/closing';
  import { netByAccount } from '../../lib/engine/ledger';
  import { addMonths, endOfMonth, namaBulan, rupiah, today, ym, tglIndo } from '../../lib/engine/util';
  import { uid } from '../../lib/engine/util';
  import TopBar from '../components/TopBar.svelte';
  import RpInput from '../components/RpInput.svelte';
  import { hashPin } from '../pin';
  import { konfirmasi, tanya } from '../lib/dialog.svelte';
  import Icon from '../components/Icon.svelte';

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
  async function tutupTahun(y: number) {
    if (!(await konfirmasi({ judul: `Tutup buku ${y}?`, pesan: 'Pendapatan dan beban tahun ini dipindahkan ke saldo laba, lalu menjadi saldo awal tahun berikutnya.', ok: 'Tutup buku' }))) return;
    try {
      mutate((dd) => { tutupBuku(dd, y); }, ['Tutup buku', String(y)]);
      toast('Tutup buku ' + y + ' selesai');
    } catch (e) { toast((e as Error).message); }
  }
  async function buka(m: string) {
    const pesan = `Jurnal otomatis bulan ${labelBulan(m)} dan sesudahnya akan dihapus, lalu dibuat ulang saat bulan ditutup kembali.`;
    if (d.pin) {
      const p = await tanya({ judul: 'Buka kunci periode', pesan: pesan + ' Masukkan PIN.', ok: 'Buka kunci', input: { sandi: true, angka: true } });
      if (p === null) return;
      if ((await hashPin(p)) !== d.pin) return toast('PIN salah');
    } else if (!(await konfirmasi({ judul: 'Buka kunci periode?', pesan, ok: 'Buka kunci', bahaya: true }))) return;
    mutate((dd) => bukaBulan(dd, m), ['Buka kunci periode', m]);
    toast('Kunci dibuka mulai ' + labelBulan(m));
  }
  void tahun;
</script>

<div class="page">
  <TopBar title="Tutup bulan" large />

  <div class="section">
    <div class="section-head">Bulan berikutnya untuk ditutup</div>
    <div class="card">
      <div class="t-title">{labelBulan(bulanBerikut)}</div>
      <p class="t-sub muted" style="margin-top:6px;line-height:1.5">Aplikasi akan mencatat otomatis penyusutan aset, harga pokok penjualan dari stok opname, dan penyisihan piutang{aturan && aturan.frekuensi !== 'tahunan' ? ', serta bagi hasil sesuai AD/ART' : ''}. Setelah itu transaksi bulan ini dikunci.</p>
      {#if !bisaTutup}<div class="note warn" style="margin-top:12px"><Icon name="calendar" size={18} /><span>Bulan ini belum berakhir. Tutup bulan bisa dilakukan mulai {tglIndo(endOfMonth(bulanBerikut))}.</span></div>{/if}
    </div>
  </div>

  {#if unitOpname.length}
    <div class="section">
      <div class="section-head">Stok opname per {tglIndo(eom)}</div>
      <div class="group">
        {#each unitOpname as u (u.id)}
          {#each akunStok(u.sifat) as [akun, lbl] (akun)}
            <div class="row field"><label for="op-{u.id}-{akun}" class="main" style="width:auto;max-width:none;flex:1;min-width:0"><div class="title wrap">{u.nama}</div><div class="sub wrap">{lbl} · tercatat {rupiah(buku(u.id, akun))}</div></label><div style="flex:none;width:132px;display:flex"><RpInput id="op-{u.id}-{akun}" bind:value={nilai[u.id + '|' + akun]} placeholder="Rp 0" /></div></div>
          {/each}
        {/each}
      </div>
      <div class="section-foot">Hitung barang yang tersisa, kalikan dengan harga beli, lalu isi totalnya.</div>
    </div>
  {/if}

  {#if aturan}
    {@const per = aturan.frekuensi === 'bulanan' || (aturan.frekuensi === 'semester' && ['06', '12'].includes(bulanBerikut.slice(5))) || (aturan.frekuensi === 'tahunan' && bulanBerikut.endsWith('-12'))}
    {#if per}
      {@const from = aturan.frekuensi === 'bulanan' ? `${bulanBerikut}-01` : aturan.frekuensi === 'semester' ? `${bulanBerikut.slice(0, 4)}-${bulanBerikut.endsWith('06') ? '01' : '07'}-01` : `${bulanBerikut.slice(0, 4)}-01-01`}
      {@const sim = hitungBagiHasil(d, from < d.mulaiPembukuan ? d.mulaiPembukuan : from, eom, aturan)}
      <div class="section">
        <div class="section-head">Simulasi pembagian hasil usaha</div>
        <div class="group">
          <div class="row"><span class="main">Laba sebelum bagi hasil</span><span class="num">{rupiah(sim.laba)}</span></div>
          <div class="row"><span class="main">Dasar pembagian</span><span class="num">{rupiah(sim.dasar)}</span></div>
          {#each sim.pos as p, i (i)}<div class="row"><span class="main">{p.nama} <span class="muted">({p.persen}%)</span></span><span class="num">{rupiah(p.jumlah)}</span></div>{/each}
        </div>
        <div class="section-foot">Mengikuti {aturan.nomorDokumen || 'Aturan AD/ART'}. Angka akhir dihitung ulang setelah penyesuaian bulan ini dibuat.</div>
      </div>
    {/if}
  {/if}

  <button class="btn block" disabled={!bisaTutup} onclick={tutup}><Icon name="lock" size={19} />Tutup bulan {labelBulan(bulanBerikut)}</button>

  {#each tahunSiapTutup as y (y)}
    <div class="section mt">
      <div class="section-head">Tutup buku tahunan</div>
      <div class="card">
        <div class="t-head">Tahun {y} siap ditutup</div>
        <p class="t-sub muted" style="margin:6px 0 14px;line-height:1.5">Semua bulan sudah ditutup. Tutup buku memindahkan laba atau rugi ke saldo laba dan menjadi saldo awal tahun berikutnya.</p>
        <button class="btn block" onclick={() => tutupTahun(y)}>Tutup buku {y}</button>
      </div>
    </div>
  {/each}

  {#if d.bulanDitutup.length}
    <div class="section mt">
      <div class="section-head">Sudah ditutup</div>
      <div class="group">
        {#each [...d.bulanDitutup].reverse().slice(0, 24) as m (m)}
          <div class="row">
            <Icon name="lock" size={17} class="faint" />
            <span class="main">{labelBulan(m)}{#if d.tahunDitutup.includes(Number(m.slice(0, 4))) && m.endsWith('-12')}<span class="badge green" style="margin-left:8px">Tutup buku</span>{/if}</span>
            <button class="link t-sub" onclick={() => buka(m)}>Buka kunci</button>
          </div>
        {/each}
      </div>
      <div class="section-foot">Buka kunci hanya bila perlu mengoreksi transaksi di bulan tersebut.</div>
    </div>
  {/if}
</div>
