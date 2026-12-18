<script lang="ts">
  import { app, batalkanTransaksi, toast } from '../../lib/data/store.svelte';
  import { accountIndex, unitName } from '../../lib/engine/ledger';
  import { terkunci } from '../../lib/engine/closing';
  import { LABEL_JENIS } from '../../lib/engine/transaksi';
  import { MANUAL_JENIS } from '../../lib/engine/posting';
  import { rupiah, tglIndo } from '../../lib/engine/util';
  import { back } from '../nav.svelte';
  import TopBar from '../components/TopBar.svelte';
  import TxForm from '../components/TxForm.svelte';
  import { kuitansiPDF } from '../../lib/export/pdf';

  let { id }: { id: string } = $props();
  const tx = $derived(app.data.transaksi.find((t) => t.id === id));
  const idx = $derived(accountIndex(app.data));
  let mode = $state<'lihat' | 'edit'>('lihat');
  const bisaUbah = $derived(!!tx && !tx.batal && !terkunci(app.data, tx.tanggal) && !MANUAL_JENIS.includes(tx.jenis));

  function batal() {
    const alasan = prompt('Alasan pembatalan?');
    if (!alasan) return;
    try {
      batalkanTransaksi(id, alasan);
      toast('Transaksi dibatalkan');
      back();
    } catch (e) {
      toast((e as Error).message);
    }
  }
</script>

<div class="page">
  <TopBar title={tx?.nomor ?? 'Transaksi'} />
  {#if !tx}
    <p>Tidak ditemukan.</p>
  {:else if mode === 'edit'}
    <TxForm jenis={tx.jenis} edit={tx} onsaved={() => (mode = 'lihat')} />
    <button class="ghost block" onclick={() => (mode = 'lihat')}>Batal edit</button>
  {:else}
    <div class="card">
      {#if tx.batal}<div class="notice err">Transaksi ini sudah dibatalkan.</div>{/if}
      <div style="font-size:1.6rem;font-weight:800">{rupiah(tx.nominal)}</div>
      <div>{tx.keterangan}</div>
      <div class="muted small">{LABEL_JENIS[tx.jenis]} · {tglIndo(tx.tanggal)} · {unitName(app.data, tx.unitId)}{tx.pihak ? ' · ' + tx.pihak : ''}{tx.jatuhTempo ? ' · jatuh tempo ' + tglIndo(tx.jatuhTempo) : ''}</div>
      {#if tx.items?.length}
        <ul class="small">{#each tx.items as it, i (i)}<li>{app.data.barang.find((b) => b.id === it.barangId)?.nama} × {it.qty} @ {rupiah(it.harga)}</li>{/each}</ul>
      {/if}
      {#if tx.fotoNota}<img src={tx.fotoNota} alt="Nota" style="max-width:100%;border-radius:8px;margin-top:8px" />{/if}
    </div>
    <div class="card">
      <h3>Jurnal otomatis</h3>
      <div class="scroll-x">
        <table class="rpt">
          <thead><tr><th>Akun</th><th>Unit</th><th class="num">Debit</th><th class="num">Kredit</th></tr></thead>
          <tbody>
            {#each tx.lines as l, i (i)}
              <tr><td>{l.akun} {idx.get(l.akun)?.name}</td><td class="small">{unitName(app.data, l.unitId)}</td><td class="num">{l.debit ? rupiah(l.debit, false) : ''}</td><td class="num">{l.kredit ? rupiah(l.kredit, false) : ''}</td></tr>
            {/each}
          </tbody>
        </table>
      </div>
    </div>
    <div class="actions">
      {#if tx.jenis === 'masuk' || tx.jenis === 'keluar'}<button class="sec" onclick={() => kuitansiPDF(app.data, tx)}>🧾 Kuitansi PDF</button>{/if}
      {#if bisaUbah}<button class="sec" onclick={() => (mode = 'edit')}>✏️ Edit</button>{/if}
      {#if bisaUbah}<button class="danger" onclick={batal}>Batalkan</button>{/if}
    </div>
    {#if !bisaUbah && !tx.batal}<p class="muted small">Transaksi otomatis atau di periode terkunci tidak bisa diubah. Buka kunci periode di menu Akhir Periode bila perlu koreksi.</p>{/if}
  {/if}
</div>
