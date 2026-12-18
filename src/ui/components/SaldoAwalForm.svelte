<script lang="ts">
  import DateInput from './DateInput.svelte';
  import { app, mutate, toast } from '../../lib/data/store.svelte';
  import { inputKosong, ringkasSaldoAwal, simpanSaldoAwal, type InputSaldoAwal } from '../../lib/engine/saldoAwal';
  import { AKUN_ASET } from '../../lib/engine/aset';
  import type { JenisAset } from '../../lib/engine/types';
  import { PUSAT } from '../../lib/engine/types';
  import { dayBefore, rupiah, tglIndo } from '../../lib/engine/util';
  import RpInput from './RpInput.svelte';
  import Icon from './Icon.svelte';
  import Select from './Select.svelte';
  import Switch from './Switch.svelte';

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

  const unitOpts = $derived(units.map((u) => ({ v: u.id, l: u.nama })));
  const multi = $derived(units.length > 1);
  const jenisOpts = Object.entries(AKUN_ASET).map(([k, v]) => ({ v: k, l: v.label + (v.masaTahun ? ` · ${v.masaTahun} th` : '') }));
  function hitungSusut(a: (typeof inp.aset)[number]) {
    const m = AKUN_ASET[a.jenis as JenisAset];
    if (!m.masaTahun) { a.akumulasi = 0; return; }
    const bln = Math.max(0, (Number(tgl.slice(0, 4)) - Number(a.tanggalPerolehan.slice(0, 4))) * 12 + Number(tgl.slice(5, 7)) - Number(a.tanggalPerolehan.slice(5, 7)));
    a.akumulasi = Math.min(a.harga, Math.round((a.harga / (m.masaTahun * 12)) * bln));
  }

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

<div class="note" style="margin-bottom:24px"><Icon name="info" size={18} /><span>Isi posisi keuangan per <b>{tglIndo(tgl)}</b>, sehari sebelum mulai pembukuan. Lewati bagian yang tidak ada. Saldo laba dihitung otomatis sebagai penyeimbang.</span></div>

<div class="section">
  <div class="section-head">1 · Uang di kas & bank</div>
  <div class="group">
    {#each inp.kas as k (k.tempatUangId)}
      <div class="row field"><label for="sk-{k.tempatUangId}">{app.data.tempatUang.find((x) => x.id === k.tempatUangId)?.nama}</label><RpInput id="sk-{k.tempatUangId}" bind:value={k.saldo} /></div>
    {/each}
  </div>
</div>

<div class="section">
  <div class="section-head">2 · Piutang</div>
  {#each inp.piutang as p, i (i)}
    <div class="group" style="margin-bottom:10px">
      <div class="row field"><label for="pp-{i}">Pelanggan</label><input id="pp-{i}" bind:value={p.pihak} placeholder="Nama" /></div>
      <div class="row field"><label for="pj-{i}">Jumlah</label><RpInput id="pj-{i}" bind:value={p.jumlah} /></div>
      <div class="row field"><label for="pt-{i}">Jatuh tempo</label><DateInput id="pt-{i}" bind:value={p.jatuhTempo} /></div>
      {#if multi}<div class="row field"><label for="pu-{i}">Unit</label><Select id="pu-{i}" bind:value={p.unitId} options={unitOpts} /></div>{/if}
      <button class="row tap danger center-text" onclick={() => inp.piutang.splice(i, 1)}>Hapus piutang ini</button>
    </div>
  {/each}
  <button class="btn tinted block" onclick={() => inp.piutang.push({ pihak: '', unitId: PUSAT, jumlah: 0, jatuhTempo: tgl })}><Icon name="plus" size={20} />Tambah piutang</button>
  <div class="section-foot">Orang atau lembaga yang masih berutang kepada BUM Desa.</div>
</div>

{#if unitStok.length}
  <div class="section">
    <div class="section-head">3 · Stok barang</div>
    <div class="group">
      {#each unitStok as u (u.id)}
        {@const ada = inp.persediaan.find((p) => p.unitId === u.id)}
        {#if ada}
          <div class="row field"><label for="ps-{u.id}">{u.nama}</label><RpInput id="ps-{u.id}" bind:value={ada.nilai} /></div>
        {:else}
          <button class="row tap" onclick={() => inp.persediaan.push({ unitId: u.id, akun: u.sifat === 'produksi' ? '1.1.05.02' : '1.1.05.01', nilai: 0 })}><span class="main">{u.nama}</span><span class="accent">Isi nilai stok</span></button>
        {/if}
      {/each}
    </div>
    <div class="section-foot">Nilai stok hasil stok opname, dihitung dengan harga beli.</div>
  </div>
{/if}

<div class="section">
  <div class="section-head">{unitStok.length ? 4 : 3} · Aset tetap</div>
  {#each inp.aset as a, i (i)}
    <div class="group" style="margin-bottom:10px">
      <div class="row field"><label for="an-{i}">Nama aset</label><input id="an-{i}" bind:value={a.nama} placeholder="Motor roda tiga" /></div>
      <div class="row field"><label for="aj-{i}">Jenis</label><Select id="aj-{i}" bind:value={a.jenis} options={jenisOpts} /></div>
      <div class="row field"><label for="at-{i}">Tanggal beli</label><DateInput id="at-{i}" bind:value={a.tanggalPerolehan} /></div>
      <div class="row field"><label for="ah-{i}">Harga beli</label><RpInput id="ah-{i}" bind:value={a.harga} /></div>
      <div class="row field"><label for="ak-{i}">Sudah disusutkan</label><RpInput id="ak-{i}" bind:value={a.akumulasi} /></div>
      {#if multi}<div class="row field"><label for="au-{i}">Unit</label><Select id="au-{i}" bind:value={a.unitId} options={unitOpts} /></div>{/if}
      <div class="row" style="gap:0;padding:0">
        <button class="row tap accent center-text" style="flex:1" onclick={() => hitungSusut(a)}><Icon name="calculator" size={18} />Hitung penyusutan</button>
        <button class="row tap danger center-text" style="flex:1;border-left:0.5px solid var(--sep)" onclick={() => inp.aset.splice(i, 1)}>Hapus</button>
      </div>
    </div>
  {/each}
  <button class="btn tinted block" onclick={() => inp.aset.push({ nama: '', jenis: 'meubel', unitId: PUSAT, tanggalPerolehan: tgl, harga: 0, akumulasi: 0 })}><Icon name="plus" size={20} />Tambah aset</button>
  <div class="section-foot">Tanah, gedung, kendaraan, mesin, peralatan, dan meubel. "Hitung penyusutan" mengisi otomatis sesuai masa manfaat Kepmendesa.</div>
</div>

<div class="section">
  <div class="section-head">{unitStok.length ? 5 : 4} · Utang</div>
  {#each inp.utang as u, i (i)}
    <div class="group" style="margin-bottom:10px">
      <div class="row field"><label for="un-{i}">Kepada</label><input id="un-{i}" bind:value={u.pihak} placeholder="Nama" /></div>
      <div class="row field"><label for="uj-{i}">Jumlah</label><RpInput id="uj-{i}" bind:value={u.jumlah} /></div>
      <div class="row field"><label for="ut-{i}">Jatuh tempo</label><DateInput id="ut-{i}" bind:value={u.jatuhTempo} /></div>
      <div class="row"><span class="main">Jangka panjang (lebih dari 1 tahun)</span><Switch bind:checked={u.jangkaPanjang} label="Jangka panjang" /></div>
      <button class="row tap danger center-text" onclick={() => inp.utang.splice(i, 1)}>Hapus utang ini</button>
    </div>
  {/each}
  <button class="btn tinted block" onclick={() => inp.utang.push({ pihak: '', unitId: PUSAT, jumlah: 0, jatuhTempo: tgl })}><Icon name="plus" size={20} />Tambah utang</button>
</div>

<div class="section">
  <div class="section-head">{unitStok.length ? 6 : 5} · Modal</div>
  <div class="group">
    <div class="row field"><label for="m-desa">Modal desa</label><RpInput id="m-desa" bind:value={inp.modalDesa} /></div>
    <div class="row field"><label for="m-masy">Modal masyarakat</label><RpInput id="m-masy" bind:value={inp.modalMasyarakat} /></div>
    <div class="row field"><label for="m-don">Hibah / donasi</label><RpInput id="m-don" bind:value={inp.donasi} /></div>
  </div>
  <div class="section-foot">Total penyertaan modal sampai {tglIndo(tgl)}.</div>
</div>

<div class="section">
  <div class="section-head">Ringkasan</div>
  <div class="group">
    <div class="row"><span class="main">Total aset</span><span class="num">{rupiah(r.aset)}</span></div>
    <div class="row"><span class="main">Total utang</span><span class="num">{rupiah(r.kewajiban)}</span></div>
    <div class="row"><span class="main">Modal</span><span class="num">{rupiah(r.modal)}</span></div>
    <div class="row"><span class="main" style="font-weight:600">Saldo laba (penyeimbang)</span><span class="num" style="font-weight:600" class:neg={r.saldoLabaPenyeimbang < 0}>{rupiah(r.saldoLabaPenyeimbang)}</span></div>
  </div>
  {#if r.saldoLabaPenyeimbang < 0}<div class="note warn" style="margin-top:10px"><Icon name="triangle-alert" size={18} /><span>Saldo laba negatif berarti ada akumulasi rugi. Periksa kembali angka di atas sebelum menyimpan.</span></div>{/if}
</div>

<button class="btn block" onclick={simpan}>Simpan saldo awal</button>
