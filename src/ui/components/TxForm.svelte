<script lang="ts">
  import NumInput from './NumInput.svelte';
  import DateInput from './DateInput.svelte';
  import { app, mutate, simpanTransaksi, toast } from '../../lib/data/store.svelte';
  import { AKUN_ASET } from '../../lib/engine/aset';
  import { accountIndex } from '../../lib/engine/ledger';
  import { stokBarang, avgCost } from '../../lib/engine/posting';
  import { tagihanTerbuka } from '../../lib/engine/piutang';
  import { LABEL_JENIS } from '../../lib/engine/transaksi';
  import type { Aset, ItemBaris, JenisAset, JenisTransaksi, Kategori, Transaksi } from '../../lib/engine/types';
  import { PUSAT } from '../../lib/engine/types';
  import { rupiah, today, uid } from '../../lib/engine/util';
  import RpInput from './RpInput.svelte';
  import Select from './Select.svelte';
  import Icon from './Icon.svelte';

  let { jenis, kategoriId = undefined, edit = undefined, onsaved }: { jenis: JenisTransaksi; kategoriId?: string; edit?: Transaksi; onsaved?: () => void } = $props();

  const d = app.data;
  const kat: Kategori | undefined = d.kategori.find((k) => k.id === (edit?.kategoriId ?? kategoriId));
  const idx = accountIndex(d);
  const unitsAktif = d.unit.filter((u) => u.aktif);
  const terakhirUnit = localStorage.getItem('bd:unit') ?? PUSAT;

  let f = $state({
    tanggal: edit?.tanggal ?? today(),
    unitId: edit?.unitId ?? (unitsAktif.some((u) => u.id === terakhirUnit) ? terakhirUnit : PUSAT),
    nominal: edit?.nominal ?? 0,
    keterangan: edit?.keterangan ?? '',
    kasId: edit?.kasId ?? localStorage.getItem('bd:kas') ?? d.tempatUang[0]?.id,
    kasTujuanId: edit?.kasTujuanId ?? d.tempatUang[1]?.id ?? d.tempatUang[0]?.id,
    pihak: edit?.pihak ?? '',
    jatuhTempo: edit?.jatuhTempo ?? '',
    bunga: edit?.bunga ?? 0,
    akunLawan: edit?.akunLawan ?? '',
    asetId: edit?.asetId ?? '',
    fotoNota: edit?.fotoNota ?? '',
  });
  let items = $state<ItemBaris[]>(edit?.items ? JSON.parse(JSON.stringify(edit.items)) : []);
  let asetBaru = $state({ nama: '', jenis: 'meubel' as JenisAset, masaTahun: AKUN_ASET.meubel.masaTahun });

  const unit = $derived(d.unit.find((u) => u.id === f.unitId));
  const modeBarang = $derived(unit?.modeStok === 'barang' && (kat?.khusus === 'jual_stok' || kat?.khusus === 'beli_stok' || jenis === 'jual_tempo' || jenis === 'beli_tempo'));
  const barangUnit = $derived(d.barang.filter((b) => b.unitId === f.unitId && b.aktif));
  const stok = $derived(modeBarang ? stokBarang(d) : new Map());
  const perluPihak = $derived(kat?.khusus === 'pelunasan_piutang' || kat?.khusus === 'bayar_utang' || kat?.khusus === 'angsuran' || jenis === 'jual_tempo' || jenis === 'beli_tempo');
  const daftarPihak = $derived(
    kat?.khusus === 'pelunasan_piutang' ? tagihanTerbuka(d, '1.1.03.01', f.tanggal) : kat?.khusus === 'bayar_utang' ? tagihanTerbuka(d, '2.1.01.01', f.tanggal) : [],
  );
  const jual = (kat?.khusus === 'jual_stok' || jenis === 'jual_tempo');
  $effect(() => {
    if (modeBarang && items.length) f.nominal = items.reduce((s, it) => s + Math.round(it.qty * it.harga), 0);
  });

  function akunPendapatan(): string {
    return unit?.akunPendapatan ?? '7.1.99.99';
  }

  const pilihanBeliTempo = [
    { v: 'persediaan', l: 'Barang dagangan / bahan (stok)' },
    ...d.kategori.filter((k) => k.arah === 'keluar' && !k.khusus && k.aktif).map((k) => ({ v: k.akun, l: k.nama })),
    { v: 'aset', l: 'Aset tetap' },
  ];
  let pilihBeliTempo = $state(edit?.asetId ? 'aset' : edit?.akunLawan?.startsWith('1.1.05') ? 'persediaan' : edit?.akunLawan ?? 'persediaan');

  async function ambilFoto(e: Event) {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    const img = new Image();
    img.src = URL.createObjectURL(file);
    await img.decode();
    const s = Math.min(1, 1024 / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = img.width * s;
    c.height = img.height * s;
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    f.fotoNota = c.toDataURL('image/jpeg', 0.6);
  }

  const kasOpts = d.tempatUang.filter((k) => k.aktif).map((k) => ({ v: k.id, l: k.nama }));
  const unitOpts = unitsAktif.map((u) => ({ v: u.id, l: u.nama }));
  const asetOpts = [{ v: '', l: 'Pilih aset' }, ...d.aset.filter((a) => !a.tanggalLepas || a.id === edit?.asetId).map((a) => ({ v: a.id, l: a.nama }))];
  const jenisAsetOpts = Object.entries(AKUN_ASET).map(([k, v]) => ({ v: k, l: v.label }));
  let fileEl = $state<HTMLInputElement>();
  let sibuk = $state(false);

  function simpan() {
    try {
      if (!f.keterangan.trim()) f.keterangan = kat?.nama ?? LABEL_JENIS[jenis];
      const tx: Partial<Transaksi> & Pick<Transaksi, 'jenis' | 'tanggal'> = {
        id: edit?.id,
        jenis,
        tanggal: f.tanggal,
        unitId: f.unitId,
        nominal: f.nominal,
        keterangan: f.keterangan.trim(),
        kategoriId: kat?.id,
        pihak: f.pihak.trim() || undefined,
        fotoNota: f.fotoNota || undefined,
        items: modeBarang && items.length ? $state.snapshot(items) : undefined,
      };
      if (perluPihak && !tx.pihak) throw new Error('Isi nama pelanggan/pemasok/pemberi pinjaman.');
      if (jenis === 'masuk' || jenis === 'keluar' || jenis === 'jual_aset' || jenis === 'pindah') tx.kasId = f.kasId;
      if (jenis === 'pindah') {
        tx.kasTujuanId = f.kasTujuanId;
        if (f.kasId === f.kasTujuanId) throw new Error('Kas asal dan tujuan sama.');
        tx.unitId = d.tempatUang.find((k) => k.id === f.kasId)?.unitId ?? PUSAT;
      }
      if (jenis === 'masuk' || jenis === 'keluar') tx.akunLawan = kat?.akun === 'PENDAPATAN_UNIT' ? akunPendapatan() : kat?.akun;
      if (kat?.khusus === 'angsuran') tx.bunga = f.bunga;
      if (jenis === 'jual_tempo') { tx.akunLawan = akunPendapatan(); tx.jatuhTempo = f.jatuhTempo || f.tanggal; }
      if (jenis === 'beli_tempo') {
        tx.jatuhTempo = f.jatuhTempo || f.tanggal;
        tx.akunLawan = pilihBeliTempo === 'persediaan' ? (unit?.sifat === 'produksi' ? '1.1.05.02' : '1.1.05.01') : pilihBeliTempo === 'aset' ? undefined : pilihBeliTempo;
      }
      if (jenis === 'jual_aset') {
        if (!f.asetId) throw new Error('Pilih aset yang dijual/dilepas.');
        tx.asetId = f.asetId;
        tx.unitId = d.aset.find((a) => a.id === f.asetId)?.unitId ?? f.unitId;
      }
      const butuhAsetBaru = kat?.khusus === 'beli_aset' || (jenis === 'beli_tempo' && pilihBeliTempo === 'aset');
      if (butuhAsetBaru) {
        if (edit?.asetId) {
          tx.asetId = edit.asetId;
          mutate((dd) => { const a = dd.aset.find((x) => x.id === edit.asetId); if (a) { a.harga = f.nominal; a.tanggalPerolehan = f.tanggal; a.unitId = f.unitId; } });
        } else {
          if (!asetBaru.nama.trim()) throw new Error('Isi nama aset.');
          const a: Aset = { id: uid(), nama: asetBaru.nama.trim(), jenis: asetBaru.jenis, unitId: f.unitId, tanggalPerolehan: f.tanggal, harga: f.nominal, masaManfaatBulan: asetBaru.jenis === 'tanah' ? 0 : asetBaru.masaTahun * 12, akumulasiAwal: 0, dariSaldoAwal: false };
          mutate((dd) => { dd.aset.push(a); });
          tx.asetId = a.id;
          if (!f.keterangan || f.keterangan === kat?.nama) tx.keterangan = 'Beli ' + a.nama;
        }
      }
      simpanTransaksi(tx);
      if (jenis === 'jual_aset') mutate((dd) => { const a = dd.aset.find((x) => x.id === f.asetId); if (a) a.tanggalLepas = f.tanggal; });
      localStorage.setItem('bd:unit', f.unitId);
      if (f.kasId) localStorage.setItem('bd:kas', f.kasId);
      const nomor = edit ? edit.nomor : app.data.transaksi.at(-1)?.nomor;
      toast('Tersimpan ' + (nomor ?? ''));
      if (!edit) { f.nominal = 0; f.keterangan = ''; f.pihak = ''; f.bunga = 0; f.fotoNota = ''; items = []; asetBaru.nama = ''; }
      onsaved?.();
    } catch (e) {
      toast((e as Error).message);
    }
  }
</script>

<div class="section">
  <div class="card" style="padding:4px 16px 12px">
    <RpInput big bind:value={f.nominal} />
    <div class="t-foot muted center">{LABEL_JENIS[jenis]}{kat ? ' · ' + kat.nama : ''}</div>
  </div>
</div>

<div class="section">
  <div class="group">
    <div class="row field"><label for="tx-tgl">Tanggal</label><DateInput id="tx-tgl" bind:value={f.tanggal} /></div>
    {#if jenis !== 'pindah' && jenis !== 'jual_aset' && unitOpts.length > 1}
      <div class="row field"><label for="tx-unit">Unit usaha</label><Select id="tx-unit" bind:value={f.unitId} options={unitOpts} /></div>
    {/if}
    {#if jenis === 'masuk' || jenis === 'keluar' || jenis === 'jual_aset' || jenis === 'pindah'}
      <div class="row field"><label for="tx-kas">{jenis === 'pindah' ? 'Dari' : jenis === 'keluar' ? 'Dibayar dari' : 'Diterima di'}</label><Select id="tx-kas" bind:value={f.kasId as string} options={kasOpts} /></div>
    {/if}
    {#if jenis === 'pindah'}
      <div class="row field"><label for="tx-ke">Ke</label><Select id="tx-ke" bind:value={f.kasTujuanId as string} options={kasOpts} /></div>
    {/if}
    {#if perluPihak}
      <div class="row field"><label for="tx-pihak">{kat?.khusus === 'pelunasan_piutang' || jenis === 'jual_tempo' ? 'Pelanggan' : kat?.khusus === 'angsuran' ? 'Pemberi pinjaman' : 'Pemasok'}</label>
        <input id="tx-pihak" bind:value={f.pihak} list="daftar-pihak" placeholder="Nama" />
        <datalist id="daftar-pihak">{#each [...new Set(daftarPihak.map((x) => x.pihak))] as p (p)}<option value={p}></option>{/each}</datalist>
      </div>
    {/if}
    {#if jenis === 'jual_tempo' || jenis === 'beli_tempo'}
      <div class="row field"><label for="tx-jt">Jatuh tempo</label><DateInput id="tx-jt" bind:value={f.jatuhTempo} /></div>
    {/if}
    {#if jenis === 'beli_tempo'}
      <div class="row field"><label for="tx-beli">Yang dibeli</label><Select id="tx-beli" bind:value={pilihBeliTempo} options={pilihanBeliTempo.map((o) => ({ v: o.v, l: o.l }))} /></div>
    {/if}
    {#if kat?.khusus === 'angsuran'}
      <div class="row field"><label for="tx-bunga">Bagian bunga</label><RpInput id="tx-bunga" bind:value={f.bunga} /></div>
    {/if}
    {#if jenis === 'jual_aset'}
      <div class="row field"><label for="tx-aset">Aset</label><Select id="tx-aset" bind:value={f.asetId} options={asetOpts} /></div>
    {/if}
    <div class="row field"><label for="tx-ket">Keterangan</label><input id="tx-ket" bind:value={f.keterangan} placeholder={kat?.nama ?? 'Opsional'} /></div>
  </div>
  {#if kat?.khusus === 'angsuran'}<div class="section-foot">Pokok pinjaman: {rupiah(f.nominal - f.bunga)}</div>{/if}
  {#if jenis === 'jual_aset'}<div class="section-foot">Isi jumlah uang dengan harga jual, atau 0 bila aset rusak atau hilang. Untung atau rugi dihitung otomatis.</div>{/if}
</div>

{#if daftarPihak.length}
  <div class="section">
    <div class="section-head">Tagihan yang belum lunas</div>
    <div class="group">
      {#each daftarPihak.slice(0, 6) as t (t.nomor + t.pihak)}
        <button class="row tap" onclick={() => { f.pihak = t.pihak; f.nominal = t.sisa; }}>
          <div class="main"><div class="title">{t.pihak}</div><div class="sub">{t.nomor}</div></div>
          <span class="num">{rupiah(t.sisa)}</span>
          {#if f.pihak === t.pihak}<Icon name="check" size={18} class="accent" />{/if}
        </button>
      {/each}
    </div>
    <div class="section-foot">Ketuk untuk mengisi nama dan jumlah otomatis.</div>
  </div>
{/if}

{#if (kat?.khusus === 'beli_aset' || (jenis === 'beli_tempo' && pilihBeliTempo === 'aset')) && !edit?.asetId}
  <div class="section">
    <div class="section-head">Aset baru</div>
    <div class="group">
      <div class="row field"><label for="as-nama">Nama aset</label><input id="as-nama" bind:value={asetBaru.nama} placeholder="Motor roda tiga" /></div>
      <div class="row field"><label for="as-jenis">Jenis</label><Select id="as-jenis" bind:value={asetBaru.jenis} options={jenisAsetOpts} onchange={() => (asetBaru.masaTahun = AKUN_ASET[asetBaru.jenis].masaTahun)} /></div>
      {#if asetBaru.jenis !== 'tanah'}<div class="row field"><label for="as-masa">Masa manfaat</label><NumInput id="as-masa" bind:value={asetBaru.masaTahun} /><span class="muted">tahun</span></div>{/if}
    </div>
    <div class="section-foot">Penyusutan dihitung otomatis setiap tutup bulan (garis lurus, mulai bulan berikutnya).</div>
  </div>
{/if}

{#if modeBarang}
  <div class="section">
    <div class="section-head">Barang</div>
    {#each items as it, i (i)}
      {@const b = d.barang.find((x) => x.id === it.barangId)}
      <div class="group" style="margin-bottom:10px">
        <div class="row field"><label for="br-{i}">Barang</label>
          <Select id="br-{i}" bind:value={it.barangId} options={barangUnit.map((bb) => ({ v: bb.id, l: `${bb.nama} · stok ${stok.get(bb.id)?.qty ?? 0}` }))} onchange={() => { const bb = d.barang.find((x) => x.id === it.barangId); if (bb && jual) it.harga = bb.hargaJual; }} />
        </div>
        <div class="row field"><label for="bq-{i}">Jumlah</label><NumInput id="bq-{i}" desimal bind:value={it.qty} /><span class="muted">{b?.satuan}</span></div>
        <div class="row field"><label for="bh-{i}">Harga {jual ? 'jual' : 'beli'}</label><RpInput id="bh-{i}" bind:value={it.harga} /></div>
        {#if jual}<div class="row"><span class="main t-foot muted">Harga pokok rata-rata</span><span class="t-foot muted num">{rupiah(avgCost(stok.get(it.barangId)))}</span></div>{/if}
        <button class="row tap danger center-text" onclick={() => items.splice(i, 1)}>Hapus barang ini</button>
      </div>
    {/each}
    {#if barangUnit.length}
      <button class="btn tinted block" onclick={() => items.push({ barangId: barangUnit[0].id, qty: 1, harga: jual ? barangUnit[0].hargaJual : 0 })}><Icon name="plus" size={20} />Tambah barang</button>
    {:else}
      <div class="note warn"><Icon name="info" size={18} /><span>Belum ada daftar barang untuk unit ini. Tambahkan di Lainnya › Daftar barang.</span></div>
    {/if}
  </div>
{/if}

<div class="section">
  <div class="group">
    <button class="row tap" onclick={() => fileEl?.click()}>
      <Icon name="camera" size={22} class="accent" />
      <span class="main">{f.fotoNota ? 'Ganti foto nota' : 'Tambahkan foto nota'}</span>
      {#if f.fotoNota}<img src={f.fotoNota} alt="Nota" class="thumb" />{/if}
    </button>
    {#if f.fotoNota}<button class="row tap danger" onclick={() => (f.fotoNota = '')}><Icon name="trash-2" size={20} /><span class="main">Hapus foto</span></button>{/if}
  </div>
  <input bind:this={fileEl} type="file" accept="image/*" capture="environment" onchange={ambilFoto} hidden />
  {#if kat && kat.akun !== 'PENDAPATAN_UNIT'}<div class="section-foot">Dicatat ke akun {kat.akun} {idx.get(kat.akun)?.name}.</div>{/if}
</div>

<button class="btn block" disabled={sibuk || !f.nominal && jenis !== 'jual_aset'} onclick={simpan}>{edit ? 'Simpan perubahan' : 'Simpan'}</button>

<style>
  .thumb { width: 36px; height: 36px; object-fit: cover; border-radius: 6px; }
</style>
