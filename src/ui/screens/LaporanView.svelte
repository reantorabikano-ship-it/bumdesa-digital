<script lang="ts">
  import { app } from '../../lib/data/store.svelte';
  import { arusKas, bukuBesar, jurnalUmum, labaRugi, neraca, neracaSaldo, perubahanEkuitas, type Row } from '../../lib/engine/reports';
  import { calk } from '../../lib/engine/calk';
  import { allAccounts } from '../../lib/engine/ledger';
  import { rupiah, tglIndo } from '../../lib/engine/util';
  import { lp, periode, scopeName, periodeTeks, tglBanding, adaBanding, namaLaporan, kasHarian, pdfSatu } from '../lib/laporan.svelte';
  import TopBar from '../components/TopBar.svelte';
  import ReportTable from '../components/ReportTable.svelte';
  import Icon from '../components/Icon.svelte';
  import Select from '../components/Select.svelte';

  let { id }: { id: string } = $props();
  const d = $derived(app.data);
  const p = $derived.by(() => { void lp.scope; return periode(); });
  const bd = $derived(tglBanding(p));
  const ada = $derived(adaBanding(p));
  let sibuk = $state(false);

  const hasil = $derived.by((): { rows: Row[]; cek?: string } => {
    switch (id) {
      case 'lr': return { rows: labaRugi(d, p).rows };
      case 'pe': return { rows: perubahanEkuitas(d, p).rows };
      case 'nr': { const n = neraca(d, p.to, p.scope, ada ? bd : undefined); return { rows: n.rows, cek: n.seimbang ? '' : 'Neraca belum seimbang. Periksa kembali saldo awal.' }; }
      case 'ak': { const a = arusKas(d, p); return { rows: a.rows, cek: a.cocok ? '' : 'Saldo kas akhir tidak sama dengan saldo di buku.' }; }
      default: return { rows: [] };
    }
  });
  const jurnal = $derived(id === 'ju' ? jurnalUmum(d, p) : id === 'jp' ? jurnalUmum(d, p, ['penyesuaian', 'bagi_hasil']) : id === 'jt' ? jurnalUmum(d, p, ['penutup']) : []);
  const ns = $derived(id === 'ns' ? neracaSaldo(d, p.to, p.scope) : null);
  const bb = $derived(id === 'bb' ? bukuBesar(d, lp.akunBB, p) : null);
  const akunOpts = $derived(allAccounts(d).filter((a) => !a.header).map((a) => ({ v: a.code, l: `${a.code} ${a.name}` })));
  const ck = $derived(id === 'calk' ? calk(d, p.from, p.to, p.scope) : []);
  const kasRows = $derived(id === 'kas' ? kasHarian(p) : []);
  const tglPendek = (s: string) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}` : '');

  async function pdf() { sibuk = true; try { await pdfSatu(id); } finally { sibuk = false; } }
</script>

<div class="page wide">
  <TopBar title={namaLaporan(id)}>
    {#snippet right()}<button class="nav-btn" onclick={pdf} disabled={sibuk} aria-label="Bagikan PDF"><Icon name="share" size={22} /></button>{/snippet}
  </TopBar>

  <div class="doc">
    <div class="doc-head">
      <div class="t-foot muted" style="text-transform:uppercase;letter-spacing:.04em;font-weight:600">{d.profil.nama}</div>
      <div class="t-title" style="margin-top:4px">{namaLaporan(id)}</div>
      <div class="t-foot muted" style="margin-top:4px">{scopeName()} · {id === 'nr' || id === 'ns' ? 'Per ' + tglIndo(p.to) : periodeTeks(p).replace('Untuk periode ', '')}</div>
    </div>

    {#if hasil.cek}<div class="note err" style="margin:0 0 12px"><Icon name="triangle-alert" size={18} /><span>{hasil.cek}</span></div>{/if}

    {#if hasil.rows.length}
      <ReportTable rows={hasil.rows} banding={id === 'nr' && ada} judulKolom={id === 'nr' ? p.to.slice(0, 4) : 'Rp'} judulBanding={bd.slice(0, 4)} />
    {:else if id === 'calk'}
      {#each ck as s (s.judul)}
        <h3 class="t-head" style="margin:18px 0 6px">{s.judul}</h3>
        {#each s.paragraf ?? [] as t, i (i)}<p class="t-sub" style="margin-bottom:8px;line-height:1.5">{t}</p>{/each}
        {#if s.tabel?.baris.length}<div class="scroll-x"><table class="rpt"><thead><tr>{#each s.tabel.kepala as k (k)}<th>{k}</th>{/each}</tr></thead><tbody>{#each s.tabel.baris as r, i (i)}<tr>{#each r as c, j (j)}<td class:num={j > 0}>{c}</td>{/each}</tr>{/each}</tbody></table></div>{/if}
      {/each}
    {:else if ns}
      <div class="scroll-x"><table class="rpt"><thead><tr><th>Akun</th><th class="num">Debit</th><th class="num">Kredit</th></tr></thead><tbody>
        {#each ns.rows as r (r.kode)}<tr><td>{r.nama}<div class="t-cap muted">{r.kode}</div></td><td class="num">{r.debit ? rupiah(r.debit, false) : ''}</td><td class="num">{r.kredit ? rupiah(r.kredit, false) : ''}</td></tr>{/each}
        <tr class="total grand"><td>Jumlah</td><td class="num">{rupiah(ns.totalDebit, false)}</td><td class="num">{rupiah(ns.totalKredit, false)}</td></tr>
      </tbody></table></div>
      <div class="note" class:ok={ns.seimbang} class:err={!ns.seimbang} style="margin-top:12px"><Icon name={ns.seimbang ? 'circle-check' : 'triangle-alert'} size={18} /><span>{ns.seimbang ? 'Debit dan kredit seimbang.' : 'Debit dan kredit tidak seimbang.'}</span></div>
    {:else if id === 'bb' && bb}
      <div class="group" style="margin-bottom:12px;background:var(--fill-2);box-shadow:none"><div class="row field"><label for="bb-a">Akun</label><Select id="bb-a" bind:value={lp.akunBB} options={akunOpts} /></div></div>
      <div class="scroll-x"><table class="rpt"><thead><tr><th>Tgl</th><th>Keterangan</th><th class="num">Debit</th><th class="num">Kredit</th><th class="num">Saldo</th></tr></thead><tbody>
        <tr class="bold"><td></td><td>Saldo awal</td><td></td><td></td><td class="num">{rupiah(bb.awal, false)}</td></tr>
        {#each bb.rows as r, i (i)}<tr><td class="num">{tglPendek(r.tanggal)}</td><td>{r.keterangan}<div class="t-cap muted">{r.nomor}</div></td><td class="num">{r.debit ? rupiah(r.debit, false) : ''}</td><td class="num">{r.kredit ? rupiah(r.kredit, false) : ''}</td><td class="num">{rupiah(r.saldo, false)}</td></tr>{/each}
      </tbody></table></div>
    {:else if id === 'kas'}
      {#if !kasRows.length}<div class="empty t-sub">Tidak ada uang masuk atau keluar pada periode ini.</div>{:else}
      <div class="scroll-x"><table class="rpt"><thead><tr><th>Tgl</th><th>Keterangan</th><th class="num">Masuk</th><th class="num">Keluar</th></tr></thead><tbody>
        {#each kasRows as r, i (i)}<tr><td class="num">{tglPendek(String(r[0]))}</td><td>{r[2]}<div class="t-cap muted">{r[1]}</div></td><td class="num pos">{r[3] ? rupiah(Number(r[3]), false) : ''}</td><td class="num">{r[4] ? rupiah(Number(r[4]), false) : ''}</td></tr>{/each}
      </tbody></table></div>{/if}
    {:else}
      {#if !jurnal.length}<div class="empty t-sub">Tidak ada jurnal pada periode ini.</div>{:else}
      <div class="scroll-x"><table class="rpt"><thead><tr><th>Akun</th><th class="num">Debit</th><th class="num">Kredit</th></tr></thead><tbody>
        {#each jurnal as j (j.tx.id)}
          <tr class="grp"><td colspan="3" style="text-transform:none;letter-spacing:0;font-size:13px">{tglIndo(j.tx.tanggal)} · {j.tx.nomor} · <span style="font-weight:400">{j.tx.keterangan}</span></td></tr>
          {#each j.lines as l, i (i)}<tr><td style={l.kredit ? 'padding-left:28px' : ''}>{l.nama}<div class="t-cap muted">{l.akun}</div></td><td class="num">{l.debit ? rupiah(l.debit, false) : ''}</td><td class="num">{l.kredit ? rupiah(l.kredit, false) : ''}</td></tr>{/each}
        {/each}
      </tbody></table></div>{/if}
    {/if}
  </div>

  <button class="btn tinted block mt" onclick={pdf} disabled={sibuk}><Icon name="file-down" size={20} />{sibuk ? 'Menyiapkan PDF…' : 'Simpan atau bagikan PDF'}</button>
</div>

<style>
  .doc { background: var(--bg-2); border-radius: var(--r-lg); padding: 20px 14px 14px; box-shadow: var(--shadow-1); }
  .doc-head { text-align: center; padding: 0 8px 18px; }
  @media (min-width: 720px) { .doc { padding: 32px 28px 24px; } }
</style>
