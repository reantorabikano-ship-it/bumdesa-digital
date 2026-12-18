<script lang="ts">
  import { app, batalkanTransaksi, toast } from '../../lib/data/store.svelte';
  import { accountIndex, unitName } from '../../lib/engine/ledger';
  import { terkunci } from '../../lib/engine/closing';
  import { isKas } from '../../lib/engine/coa';
  import { LABEL_JENIS } from '../../lib/engine/transaksi';
  import { MANUAL_JENIS } from '../../lib/engine/posting';
  import { rupiah, tglIndo } from '../../lib/engine/util';
  import { back } from '../nav.svelte';
  import { tanya } from '../lib/dialog.svelte';
  import TopBar from '../components/TopBar.svelte';
  import TxForm from '../components/TxForm.svelte';
  import Icon from '../components/Icon.svelte';
  import { kuitansiPDF } from '../../lib/export/pdf';

  let { id }: { id: string } = $props();
  const tx = $derived(app.data.transaksi.find((t) => t.id === id));
  const idx = $derived(accountIndex(app.data));
  let mode = $state<'lihat' | 'edit'>('lihat');
  let lihatFoto = $state(false);
  const bisaUbah = $derived(!!tx && !tx.batal && !terkunci(app.data, tx.tanggal) && !MANUAL_JENIS.includes(tx.jenis));
  const arus = $derived(tx ? tx.lines.filter((l) => isKas(l.akun)).reduce((s, l) => s + l.debit - l.kredit, 0) : 0);
  const kas = $derived(app.data.tempatUang.find((k) => k.id === tx?.kasId));
  const kasTujuan = $derived(app.data.tempatUang.find((k) => k.id === tx?.kasTujuanId));
  const kat = $derived(app.data.kategori.find((k) => k.id === tx?.kategoriId));
  const rp = (n: number) => rupiah(n).replace('Rp', 'Rp ');

  async function batal() {
    const alasan = await tanya({ judul: 'Batalkan transaksi?', pesan: 'Transaksi tetap tersimpan dengan tanda batal agar jejak pemeriksaan terjaga. Tulis alasannya.', ok: 'Batalkan', bahaya: true, input: { placeholder: 'Contoh: salah input jumlah' } });
    if (!alasan?.trim()) return;
    try {
      batalkanTransaksi(id, alasan.trim());
      toast('Transaksi dibatalkan');
      back();
    } catch (e) {
      toast((e as Error).message);
    }
  }
</script>

<div class="page">
  {#if !tx}
    <TopBar title="Transaksi" />
    <div class="empty"><div class="t-head">Transaksi tidak ditemukan</div></div>
  {:else if mode === 'edit'}
    <TopBar title="Ubah transaksi" onback={() => (mode = 'lihat')} />
    <TxForm jenis={tx.jenis} edit={tx} onsaved={() => (mode = 'lihat')} />
  {:else}
    <TopBar title={tx.nomor} />
    <div class="hero center">
      {#if tx.batal}<span class="badge red" style="margin-bottom:10px">Dibatalkan</span>{/if}
      <div class="stat-value" class:pos={arus > 0} style="font-size:40px">{arus > 0 ? '+' : arus < 0 ? '−' : ''}{rp(Math.abs(arus || tx.nominal))}</div>
      <div class="t-head" style="margin-top:6px">{tx.keterangan}</div>
      <div class="t-foot muted" style="margin-top:2px">{tglIndo(tx.tanggal)}</div>
    </div>

    <div class="section">
      <div class="group">
        <div class="row"><span class="main">Jenis</span><span class="val">{kat?.nama ?? LABEL_JENIS[tx.jenis]}</span></div>
        <div class="row"><span class="main">Nomor bukti</span><span class="val num">{tx.nomor}</span></div>
        {#if app.data.unit.length > 1}<div class="row"><span class="main">Unit usaha</span><span class="val">{unitName(app.data, tx.unitId)}</span></div>{/if}
        {#if kas}<div class="row"><span class="main">{tx.jenis === 'pindah' ? 'Dari' : tx.jenis === 'keluar' ? 'Dibayar dari' : 'Diterima di'}</span><span class="val">{kas.nama}</span></div>{/if}
        {#if kasTujuan}<div class="row"><span class="main">Ke</span><span class="val">{kasTujuan.nama}</span></div>{/if}
        {#if tx.pihak}<div class="row"><span class="main">Pihak</span><span class="val">{tx.pihak}</span></div>{/if}
        {#if tx.jatuhTempo}<div class="row"><span class="main">Jatuh tempo</span><span class="val">{tglIndo(tx.jatuhTempo)}</span></div>{/if}
        {#if tx.bunga}<div class="row"><span class="main">Bagian bunga</span><span class="val num">{rp(tx.bunga)}</span></div>{/if}
      </div>
    </div>

    {#if tx.items?.length}
      <div class="section">
        <div class="section-head">Barang</div>
        <div class="group">
          {#each tx.items as it, i (i)}
            {@const b = app.data.barang.find((x) => x.id === it.barangId)}
            <div class="row"><div class="main"><div class="title">{b?.nama}</div><div class="sub">{it.qty} {b?.satuan} × {rp(it.harga)}</div></div><span class="num">{rp(it.qty * it.harga)}</span></div>
          {/each}
        </div>
      </div>
    {/if}

    {#if tx.fotoNota}
      <div class="section">
        <div class="section-head">Foto nota</div>
        <button class="foto" onclick={() => (lihatFoto = !lihatFoto)} class:besar={lihatFoto}><img src={tx.fotoNota} alt="Foto nota" /></button>
      </div>
    {/if}

    <div class="section">
      <div class="section-head">Jurnal otomatis</div>
      <div class="card" style="padding:4px 6px">
        <div class="scroll-x">
          <table class="rpt">
            <thead><tr><th>Akun</th><th class="num">Debit</th><th class="num">Kredit</th></tr></thead>
            <tbody>
              {#each tx.lines as l, i (i)}
                <tr><td style={l.kredit ? 'padding-left:26px' : ''}><div>{idx.get(l.akun)?.name ?? l.akun}</div><div class="t-cap muted">{l.akun}{app.data.unit.length > 1 ? ' · ' + unitName(app.data, l.unitId) : ''}</div></td><td class="num">{l.debit ? rupiah(l.debit, false) : ''}</td><td class="num">{l.kredit ? rupiah(l.kredit, false) : ''}</td></tr>
              {/each}
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <div class="section">
      <div class="group">
        {#if tx.jenis === 'masuk' || tx.jenis === 'keluar'}<button class="row tap accent" onclick={() => kuitansiPDF(app.data, tx)}><Icon name="printer" size={20} /><span class="main">Buat kuitansi PDF</span></button>{/if}
        {#if bisaUbah}<button class="row tap accent" onclick={() => (mode = 'edit')}><Icon name="pencil" size={20} /><span class="main">Ubah transaksi</span></button>{/if}
        {#if bisaUbah}<button class="row tap danger" onclick={batal}><Icon name="circle-minus" size={20} /><span class="main">Batalkan transaksi</span></button>{/if}
      </div>
      {#if !bisaUbah && !tx.batal}<div class="section-foot">{MANUAL_JENIS.includes(tx.jenis) ? 'Transaksi ini dibuat otomatis oleh aplikasi dan tidak bisa diubah langsung.' : 'Bulan transaksi ini sudah ditutup. Buka kuncinya di Lainnya › Akhir bulan bila perlu koreksi.'}</div>{/if}
    </div>
  {/if}
</div>

<style>
  .hero { padding: 18px 8px 26px; display: flex; flex-direction: column; align-items: center; }
  .foto { display: block; width: 100%; padding: 0; border: 0; background: var(--bg-2); border-radius: var(--r); overflow: hidden; cursor: zoom-in; }
  .foto img { display: block; width: 100%; max-height: 220px; object-fit: cover; }
  .foto.besar img { max-height: none; object-fit: contain; }
</style>
