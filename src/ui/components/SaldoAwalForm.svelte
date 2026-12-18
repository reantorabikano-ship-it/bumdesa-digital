<script lang="ts">
  import { app, mutate, toast } from '../../lib/data/store.svelte';
  import { inputKosong, ringkasSaldoAwal, simpanSaldoAwal, type InputSaldoAwal } from '../../lib/engine/saldoAwal';
  import { AKUN_ASET } from '../../lib/engine/aset';
  import type { JenisAset } from '../../lib/engine/types';
  import { PUSAT } from '../../lib/engine/types';
  import { dayBefore, rupiah } from '../../lib/engine/util';
  import RpInput from './RpInput.svelte';

  let { onsaved }: { onsaved?: () => void } = $props();
  const tgl = dayBefore(app.data.mulaiPembukuan);

  function dariData(): InputSaldoAwal {
    const inp = inputKosong();
    inp.kas = app.data.tempatUang.map((k) => ({ tempatUangId: k.id, saldo: 0 }));
    const sa = app.data.transaksi.find((t) => t.jenis === 'saldo_awal' && !t.batal);
    if (!sa) return inp;
    for (const l of sa.lines) {
      const k = app.data.tempatUang.find((x) => x.akun === l.akun);
      if (k) inp.kas.find((x) => x.tempatUangId === k.id)!.saldo += l.debit - l.kredit;
      else if (l.akun.startsWith('1.1.05.')) inp.persediaan.push({ unitId: l.unitId, akun: l.akun, nilai: l.debit });
      else if (l.akun === '1.1.03.01') inp.piutang.push({ pihak: l.pihak ?? '', unitId: l.unitId, jumlah: l.debit, jatuhTempo: l.jatuhTempo ?? tgl });
      else if (l.akun === '2.1.01.01' || l.akun === '2.2.02.01') inp.utang.push({ pihak: l.pihak ?? '', unitId: l.unitId, jumlah: l.kredit, jatuhTempo: l.jatuhTempo ?? tgl, jangkaPanjang: l.akun === '2.2.02.01' });
      else if (l.akun === '3.1.01.01') inp.modalDesa += l.kredit;
      else if (l.akun === '3.1.02.01') inp.modalMasyarakat += l.kredit;
      else if (l.akun === '3.4.01.01') inp.donasi += l.kredit;
    }
    for (const a of app.data.aset.filter((x) => x.dariSaldoAwal))
      inp.aset.push({ nama: a.nama, jenis: a.jenis, unitId: a.unitId, tanggalPerolehan: a.tanggalPerolehan, harga: a.harga, akumulasi: a.akumulasiAwal, masaManfaatBulan: a.masaManfaatBulan });
    return inp;
  }

  let inp = $state<InputSaldoAwal>(dariData());
  const r = $derived(ringkasSaldoAwal(inp));
  const units = $derived(app.data.unit.filter((u) => u.aktif));
  const unitStok = $derived(units.filter((u) => u.sifat === 'dagang' || u.sifat === 'produksi'));

  function simpan() {
    try {
      const snap = $state.snapshot(inp) as InputSaldoAwal;
      mutate((d) => { simpanSaldoAwal(d, snap); }, ['Simpan saldo awal', `per ${tgl}`]);
      toast('Saldo awal disimpan');
      onsaved?.();
    } catch (e) {
      toast((e as Error).message);
    }
  }
</script>

<p class="muted">Isi posisi keuangan per <b>{tgl}</b> (sehari sebelum mulai pembukuan). Lewati bagian yang tidak ada. Saldo laba dihitung otomatis sebagai penyeimbang.</p>

<h3>1. Uang (kas & bank)</h3>
<div class="card">
  {#each inp.kas as k (k.tempatUangId)}
    <label class="field"><span>{app.data.tempatUang.find((x) => x.id === k.tempatUangId)?.nama}</span><RpInput bind:value={k.saldo} /></label>
  {/each}
</div>

<h3>2. Piutang (orang yang masih berutang ke BUM Desa)</h3>
{#each inp.piutang as p, i (i)}
  <div class="card grid-auto">
    <label class="field"><span>Nama pelanggan</span><input bind:value={p.pihak} /></label>
    <label class="field"><span>Jumlah</span><RpInput bind:value={p.jumlah} /></label>
    <label class="field"><span>Jatuh tempo</span><input type="date" bind:value={p.jatuhTempo} /></label>
    <label class="field"><span>Unit</span><select bind:value={p.unitId}>{#each units as u (u.id)}<option value={u.id}>{u.nama}</option>{/each}</select></label>
    <button class="ghost" onclick={() => inp.piutang.splice(i, 1)}>Hapus</button>
  </div>
{/each}
<button class="sec block" onclick={() => inp.piutang.push({ pihak: '', unitId: PUSAT, jumlah: 0, jatuhTempo: tgl })}>+ Tambah piutang</button>

<h3 style="margin-top:16px">3. Stok barang (hasil stok opname)</h3>
{#if !unitStok.length}<p class="muted small">Tidak ada unit dagang/produksi.</p>{/if}
{#each unitStok as u (u.id)}
  {@const ada = inp.persediaan.find((p) => p.unitId === u.id)}
  <div class="card">
    <label class="field"><span>Nilai stok {u.nama} (harga beli)</span>
      {#if ada}<RpInput bind:value={ada.nilai} />{:else}<button class="ghost block" onclick={() => inp.persediaan.push({ unitId: u.id, akun: u.sifat === 'produksi' ? '1.1.05.02' : '1.1.05.01', nilai: 0 })}>Isi nilai stok</button>{/if}
    </label>
  </div>
{/each}

<h3 style="margin-top:16px">4. Aset tetap (tanah, gedung, kendaraan, mesin, meubel)</h3>
{#each inp.aset as a, i (i)}
  <div class="card grid-auto">
    <label class="field"><span>Nama aset</span><input bind:value={a.nama} /></label>
    <label class="field"><span>Jenis</span>
      <select bind:value={a.jenis}>{#each Object.entries(AKUN_ASET) as [k, v] (k)}<option value={k}>{v.label}{v.masaTahun ? ` (${v.masaTahun} th)` : ''}</option>{/each}</select>
    </label>
    <label class="field"><span>Tanggal beli</span><input type="date" bind:value={a.tanggalPerolehan} /></label>
    <label class="field"><span>Harga beli</span><RpInput bind:value={a.harga} /></label>
    <label class="field"><span>Penyusutan yang sudah berjalan s.d. {tgl}</span><RpInput bind:value={a.akumulasi} /></label>
    <label class="field"><span>Unit</span><select bind:value={a.unitId}>{#each units as u (u.id)}<option value={u.id}>{u.nama}</option>{/each}</select></label>
    <div class="actions">
      <button class="sec" onclick={() => {
        const m = AKUN_ASET[a.jenis as JenisAset];
        if (!m.masaTahun) { a.akumulasi = 0; return; }
        const bln = Math.max(0, (Number(tgl.slice(0, 4)) - Number(a.tanggalPerolehan.slice(0, 4))) * 12 + Number(tgl.slice(5, 7)) - Number(a.tanggalPerolehan.slice(5, 7)));
        a.akumulasi = Math.min(a.harga, Math.round((a.harga / (m.masaTahun * 12)) * bln));
      }}>Hitung otomatis</button>
      <button class="ghost" onclick={() => inp.aset.splice(i, 1)}>Hapus</button>
    </div>
  </div>
{/each}
<button class="sec block" onclick={() => inp.aset.push({ nama: '', jenis: 'meubel', unitId: PUSAT, tanggalPerolehan: tgl, harga: 0, akumulasi: 0 })}>+ Tambah aset</button>

<h3 style="margin-top:16px">5. Utang</h3>
{#each inp.utang as u, i (i)}
  <div class="card grid-auto">
    <label class="field"><span>Kepada</span><input bind:value={u.pihak} /></label>
    <label class="field"><span>Jumlah</span><RpInput bind:value={u.jumlah} /></label>
    <label class="field"><span>Jatuh tempo</span><input type="date" bind:value={u.jatuhTempo} /></label>
    <label class="field"><span><input type="checkbox" bind:checked={u.jangkaPanjang} /> Jangka panjang (&gt; 1 tahun)</span></label>
    <button class="ghost" onclick={() => inp.utang.splice(i, 1)}>Hapus</button>
  </div>
{/each}
<button class="sec block" onclick={() => inp.utang.push({ pihak: '', unitId: PUSAT, jumlah: 0, jatuhTempo: tgl })}>+ Tambah utang</button>

<h3 style="margin-top:16px">6. Modal</h3>
<div class="card">
  <label class="field"><span>Penyertaan modal desa (total sampai {tgl})</span><RpInput bind:value={inp.modalDesa} /></label>
  <label class="field"><span>Penyertaan modal masyarakat</span><RpInput bind:value={inp.modalMasyarakat} /></label>
  <label class="field"><span>Modal donasi / hibah</span><RpInput bind:value={inp.donasi} /></label>
</div>

<div class="card">
  <div class="grid-2">
    <div>Total aset</div><div class="num">{rupiah(r.aset)}</div>
    <div>Total utang</div><div class="num">{rupiah(r.kewajiban)}</div>
    <div>Modal</div><div class="num">{rupiah(r.modal)}</div>
    <div><b>Saldo laba (penyeimbang)</b></div><div class="num"><b>{rupiah(r.saldoLabaPenyeimbang)}</b></div>
  </div>
  {#if r.saldoLabaPenyeimbang < 0}<div class="notice" style="margin-top:10px">Saldo laba negatif (akumulasi rugi). Periksa kembali angka di atas sebelum menyimpan.</div>{/if}
</div>
<button class="block" onclick={simpan}>Simpan saldo awal</button>
