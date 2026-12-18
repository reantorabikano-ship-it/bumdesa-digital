<script lang="ts">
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

<div class="card">
  <div class="muted small">{LABEL_JENIS[jenis]}{kat ? ' · ' + kat.nama : ''}</div>
  {#if kat && kat.akun !== 'PENDAPATAN_UNIT'}<div class="muted small">Akun: {kat.akun} {idx.get(kat.akun)?.name}</div>{/if}

  <label class="field" style="margin-top:10px"><span>Jumlah uang (Rp)</span><RpInput big bind:value={f.nominal} /></label>

  <div class="grid-auto">
    <label class="field"><span>Tanggal</span><input type="date" bind:value={f.tanggal} /></label>
    {#if jenis !== 'pindah' && jenis !== 'jual_aset'}
      <label class="field"><span>Unit usaha</span>
        <select bind:value={f.unitId}>{#each unitsAktif as u (u.id)}<option value={u.id}>{u.nama}</option>{/each}</select>
      </label>
    {/if}
    {#if jenis === 'masuk' || jenis === 'keluar' || jenis === 'jual_aset' || jenis === 'pindah'}
      <label class="field"><span>{jenis === 'pindah' ? 'Dari' : jenis === 'keluar' ? 'Dibayar dari' : 'Diterima di'}</span>
        <select bind:value={f.kasId}>{#each d.tempatUang.filter((k) => k.aktif) as k (k.id)}<option value={k.id}>{k.nama}</option>{/each}</select>
      </label>
    {/if}
    {#if jenis === 'pindah'}
      <label class="field"><span>Ke</span>
        <select bind:value={f.kasTujuanId}>{#each d.tempatUang.filter((k) => k.aktif) as k (k.id)}<option value={k.id}>{k.nama}</option>{/each}</select>
      </label>
    {/if}
  </div>

  {#if perluPihak}
    <label class="field"><span>{kat?.khusus === 'pelunasan_piutang' || jenis === 'jual_tempo' ? 'Nama pelanggan' : kat?.khusus === 'angsuran' ? 'Pemberi pinjaman' : 'Nama pemasok'}</span>
      <input bind:value={f.pihak} list="daftar-pihak" />
      <datalist id="daftar-pihak">{#each [...new Set(daftarPihak.map((x) => x.pihak))] as p (p)}<option value={p}></option>{/each}</datalist>
    </label>
    {#if daftarPihak.length}
      <div class="muted small" style="margin:-6px 0 10px">
        Tagihan terbuka: {#each daftarPihak.slice(0, 6) as t (t.nomor + t.pihak)}<button class="chip" style="margin:2px;border:0" onclick={() => { f.pihak = t.pihak; f.nominal = t.sisa; }}>{t.pihak} {rupiah(t.sisa)}</button>{/each}
      </div>
    {/if}
  {/if}
  {#if jenis === 'jual_tempo' || jenis === 'beli_tempo'}
    <label class="field"><span>Jatuh tempo</span><input type="date" bind:value={f.jatuhTempo} /></label>
  {/if}
  {#if jenis === 'beli_tempo'}
    <label class="field"><span>Yang dibeli</span>
      <select bind:value={pilihBeliTempo}>{#each pilihanBeliTempo as o (o.v)}<option value={o.v}>{o.l}</option>{/each}</select>
    </label>
  {/if}
  {#if kat?.khusus === 'angsuran'}
    <label class="field"><span>Bagian bunga dari jumlah di atas</span><RpInput bind:value={f.bunga} /></label>
    <div class="muted small">Pokok pinjaman: {rupiah(f.nominal - f.bunga)}</div>
  {/if}

  {#if (kat?.khusus === 'beli_aset' || (jenis === 'beli_tempo' && pilihBeliTempo === 'aset')) && !edit?.asetId}
    <div class="grid-auto">
      <label class="field"><span>Nama aset</span><input bind:value={asetBaru.nama} placeholder="Contoh: Motor roda tiga" /></label>
      <label class="field"><span>Jenis aset</span>
        <select bind:value={asetBaru.jenis} onchange={() => (asetBaru.masaTahun = AKUN_ASET[asetBaru.jenis].masaTahun)}>
          {#each Object.entries(AKUN_ASET) as [k, v] (k)}<option value={k}>{v.label}</option>{/each}
        </select>
      </label>
      {#if asetBaru.jenis !== 'tanah'}<label class="field"><span>Masa manfaat (tahun)</span><input type="number" min="1" bind:value={asetBaru.masaTahun} /></label>{/if}
    </div>
    <div class="muted small">Penyusutan dihitung otomatis setiap tutup bulan (garis lurus, mulai bulan berikutnya).</div>
  {/if}

  {#if jenis === 'jual_aset'}
    <label class="field"><span>Aset yang dijual / dilepas</span>
      <select bind:value={f.asetId}><option value="">— pilih —</option>{#each d.aset.filter((a) => !a.tanggalLepas || a.id === edit?.asetId) as a (a.id)}<option value={a.id}>{a.nama} ({rupiah(a.harga)})</option>{/each}</select>
    </label>
    <div class="muted small">Isi "Jumlah uang" dengan harga jual (0 bila aset dihapus karena rusak). Untung/rugi dihitung otomatis.</div>
  {/if}

  {#if modeBarang}
    <h3 style="margin-top:12px">Barang</h3>
    {#each items as it, i (i)}
      {@const b = d.barang.find((x) => x.id === it.barangId)}
      <div class="grid-auto card" style="padding:10px">
        <label class="field"><span>Barang</span>
          <select bind:value={it.barangId} onchange={() => { const bb = d.barang.find((x) => x.id === it.barangId); if (bb && jual) it.harga = bb.hargaJual; }}>
            {#each barangUnit as bb (bb.id)}<option value={bb.id}>{bb.nama} (stok {stok.get(bb.id)?.qty ?? 0} {bb.satuan})</option>{/each}
          </select>
        </label>
        <label class="field"><span>Jumlah ({b?.satuan})</span><input type="number" min="0" step="any" bind:value={it.qty} /></label>
        <label class="field"><span>Harga {jual ? 'jual' : 'beli'} per {b?.satuan}</span><RpInput bind:value={it.harga} /></label>
        <div class="muted small">{jual ? 'Harga pokok rata-rata: ' + rupiah(avgCost(stok.get(it.barangId))) : ''}</div>
        <button class="ghost" onclick={() => items.splice(i, 1)}>Hapus baris</button>
      </div>
    {/each}
    {#if barangUnit.length}
      <button class="sec block" onclick={() => items.push({ barangId: barangUnit[0].id, qty: 1, harga: jual ? barangUnit[0].hargaJual : 0 })}>+ Tambah barang</button>
    {:else}
      <div class="notice">Belum ada daftar barang untuk unit ini. Tambahkan di Lainnya → Daftar Barang.</div>
    {/if}
  {/if}

  <label class="field" style="margin-top:12px"><span>Keterangan</span><input bind:value={f.keterangan} placeholder={kat?.nama ?? 'Keterangan singkat'} /></label>
  <label class="field"><span>Foto nota / kuitansi (opsional)</span><input type="file" accept="image/*" capture="environment" onchange={ambilFoto} /></label>
  {#if f.fotoNota}<img src={f.fotoNota} alt="Nota" style="max-width:160px;border-radius:8px" />{/if}

  <button class="block" style="margin-top:12px" onclick={simpan}>{edit ? 'Simpan perubahan' : 'Simpan'}</button>
</div>
