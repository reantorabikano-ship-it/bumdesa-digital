<script lang="ts">
  import { app, toast } from '../../lib/data/store.svelte';
  import { arusKas, bukuBesar, jurnalUmum, labaRugi, neraca, neracaSaldo, perubahanEkuitas, type Row } from '../../lib/engine/reports';
  import { calk } from '../../lib/engine/calk';
  import { allAccounts, unitName } from '../../lib/engine/ledger';
  import { isKas } from '../../lib/engine/coa';
  import { LABEL_JENIS } from '../../lib/engine/transaksi';
  import { dayBefore, endOfMonth, rupiah, tglIndo, today, ym } from '../../lib/engine/util';
  import ReportTable from '../components/ReportTable.svelte';
  import { buatPDF, type BagianLaporan } from '../../lib/export/pdf';
  import { buatCSV, buatExcel } from '../../lib/export/excel';

  const d = $derived(app.data);
  const now = today();
  let preset = $state<'bulan' | 'semester' | 'tahun' | 'bebas'>('bulan');
  let bulan = $state(ym(now));
  let tahun = $state(Number(now.slice(0, 4)));
  let semester = $state(Number(now.slice(5, 7)) <= 6 ? 1 : 2);
  let bebasDari = $state(`${now.slice(0, 4)}-01-01`);
  let bebasSampai = $state(now);
  let scope = $state('gabungan');
  let lap = $state<string>('lr');
  let akunBB = $state('1.1.01.01');
  let ukuran = $state<'A4' | 'FOLIO'>('A4');

  const per = $derived.by(() => {
    let from: string, to: string;
    if (preset === 'bulan') { from = `${bulan}-01`; to = endOfMonth(bulan); }
    else if (preset === 'semester') { from = `${tahun}-${semester === 1 ? '01' : '07'}-01`; to = `${tahun}-${semester === 1 ? '06-30' : '12-31'}`; }
    else if (preset === 'tahun') { from = `${tahun}-01-01`; to = `${tahun}-12-31`; }
    else { from = bebasDari; to = bebasSampai; }
    if (from < d.mulaiPembukuan) from = d.mulaiPembukuan;
    return { from, to, scope };
  });
  const scopeName = $derived(scope === 'gabungan' ? 'Laporan Gabungan' : unitName(d, scope));
  const periodeTeks = $derived(`Untuk periode ${tglIndo(per.from)} s.d. ${tglIndo(per.to)}`);
  const banding = $derived(`${Number(per.to.slice(0, 4)) - 1}-12-31`);
  const bandingAda = $derived(banding >= dayBefore(d.mulaiPembukuan));

  const LAP = [
    { id: 'lr', nama: 'Laba Rugi', ikon: '📈' },
    { id: 'pe', nama: 'Perubahan Ekuitas', ikon: '🏛️' },
    { id: 'nr', nama: 'Posisi Keuangan (Neraca)', ikon: '⚖️' },
    { id: 'ak', nama: 'Arus Kas', ikon: '💧' },
    { id: 'calk', nama: 'Catatan (CaLK)', ikon: '📝' },
  ];
  const DETAIL = [
    { id: 'ju', nama: 'Jurnal Umum' },
    { id: 'bb', nama: 'Buku Besar' },
    { id: 'ns', nama: 'Neraca Saldo' },
    { id: 'jp', nama: 'Jurnal Penyesuaian' },
    { id: 'jt', nama: 'Jurnal Penutup' },
    { id: 'kas', nama: 'Buku Kas Harian' },
  ];

  const hasil = $derived.by(() => {
    switch (lap) {
      case 'lr': return { rows: labaRugi(d, per).rows };
      case 'pe': return { rows: perubahanEkuitas(d, per).rows };
      case 'nr': { const n = neraca(d, per.to, scope, bandingAda ? banding : undefined); return { rows: n.rows, cek: n.seimbang ? '' : 'Neraca belum seimbang — periksa saldo awal.' }; }
      case 'ak': { const a = arusKas(d, per); return { rows: a.rows, cek: a.cocok ? '' : 'Saldo kas akhir tidak cocok dengan buku.' }; }
      default: return { rows: [] as Row[] };
    }
  });
  const jurnal = $derived(lap === 'ju' ? jurnalUmum(d, per) : lap === 'jp' ? jurnalUmum(d, per, ['penyesuaian', 'bagi_hasil']) : lap === 'jt' ? jurnalUmum(d, per, ['penutup']) : []);
  const ns = $derived(lap === 'ns' ? neracaSaldo(d, per.to, scope) : null);
  const bb = $derived(lap === 'bb' ? bukuBesar(d, akunBB, per) : null);
  const akunList = $derived(allAccounts(d).filter((a) => !a.header));
  const ck = $derived(lap === 'calk' ? calk(d, per.from, per.to, scope) : []);

  function bagian(id: string): BagianLaporan {
    const nama = [...LAP, ...DETAIL].find((x) => x.id === id)!.nama;
    if (id === 'lr') return { judul: 'Laporan Laba Rugi', periode: periodeTeks, rows: labaRugi(d, per).rows };
    if (id === 'pe') return { judul: 'Laporan Perubahan Ekuitas', periode: periodeTeks, rows: perubahanEkuitas(d, per).rows };
    if (id === 'nr') return { judul: 'Laporan Posisi Keuangan (Neraca)', periode: `Per ${tglIndo(per.to)}${bandingAda ? ' dan ' + tglIndo(banding) : ''}`, rows: neraca(d, per.to, scope, bandingAda ? banding : undefined).rows, banding: bandingAda ? { kolom: per.to.slice(0, 4), kolomBanding: banding.slice(0, 4) } : undefined };
    if (id === 'ak') return { judul: 'Laporan Arus Kas', periode: periodeTeks + ' (metode langsung)', rows: arusKas(d, per).rows };
    if (id === 'calk') return { judul: 'Catatan atas Laporan Keuangan', periode: periodeTeks, calk: calk(d, per.from, per.to, scope) };
    if (id === 'ns') { const n = neracaSaldo(d, per.to, scope); return { judul: 'Neraca Saldo', periode: 'Per ' + tglIndo(per.to), tabel: { kepala: ['Kode', 'Nama akun', 'Debit', 'Kredit'], baris: [...n.rows.map((r) => [r.kode, r.nama, r.debit, r.kredit]), ['', 'JUMLAH', n.totalDebit, n.totalKredit]] } }; }
    if (id === 'bb') { const b = bukuBesar(d, akunBB, per); return { judul: 'Buku Besar ' + akunBB + ' ' + (akunList.find((a) => a.code === akunBB)?.name ?? ''), periode: periodeTeks, tabel: { kepala: ['Tanggal', 'Bukti', 'Keterangan', 'Debit', 'Kredit', 'Saldo'], baris: [['', '', 'Saldo awal', '', '', b.awal], ...b.rows.map((r) => [r.tanggal, r.nomor, r.keterangan, r.debit, r.kredit, r.saldo])] } }; }
    if (id === 'kas') return { judul: 'Buku Kas Harian', periode: periodeTeks, tabel: { kepala: ['Tanggal', 'Bukti', 'Keterangan', 'Masuk', 'Keluar'], baris: kasHarian() } };
    const j = id === 'ju' ? jurnalUmum(d, per) : id === 'jp' ? jurnalUmum(d, per, ['penyesuaian', 'bagi_hasil']) : jurnalUmum(d, per, ['penutup']);
    return { judul: nama, periode: periodeTeks, tabel: { kepala: ['Tanggal', 'Bukti', 'Akun', 'Debit', 'Kredit'], baris: j.flatMap((x) => x.lines.map((l, i) => [i ? '' : x.tx.tanggal, i ? '' : x.tx.nomor, `${l.akun} ${l.nama}`, l.debit || '', l.kredit || ''])) } };
  }
  function kasHarian() {
    return d.transaksi
      .filter((t) => !t.batal && t.tanggal >= per.from && t.tanggal <= per.to)
      .sort((a, b) => a.tanggal.localeCompare(b.tanggal))
      .map((t) => { const c = t.lines.filter((l) => isKas(l.akun) && (scope === 'gabungan' || l.unitId === scope)).reduce((s, l) => s + l.debit - l.kredit, 0); return [t.tanggal, t.nomor, t.keterangan, c > 0 ? c : '', c < 0 ? -c : ''] as (string | number)[]; })
      .filter((r) => r[3] !== '' || r[4] !== '');
  }
  const kasRows = $derived(lap === 'kas' ? kasHarian() : []);

  const fname = (s: string) => `${(d.profil.nama || 'bumdesa').replace(/[^a-z0-9]+/gi, '-')}-${s}-${per.from}-${per.to}`;
  async function pdfIni() {
    try { await buatPDF(d, scopeName, [bagian(lap)], fname(lap) + '.pdf', ukuran); } catch (e) { toast('Gagal membuat PDF: ' + (e as Error).message); }
  }
  async function pdfPaket() {
    try { await buatPDF(d, scopeName, ['lr', 'pe', 'nr', 'ak', 'calk'].map(bagian), fname('laporan-keuangan') + '.pdf', ukuran); } catch (e) { toast('Gagal membuat PDF: ' + (e as Error).message); }
  }
  async function excelPaket() {
    try {
      const ids = ['lr', 'pe', 'nr', 'ak', 'ns', 'ju'];
      await buatExcel(`${d.profil.nama} — ${scopeName} — ${periodeTeks}`, ids.map((id) => { const b = bagian(id); return { nama: b.judul, rows: b.rows, tabel: b.tabel }; }), fname('laporan') + '.xlsx');
    } catch (e) { toast('Gagal membuat Excel: ' + (e as Error).message); }
  }
  async function csvJurnal() {
    const j = jurnalUmum(d, per);
    await buatCSV(['Tanggal', 'Bukti', 'Jenis', 'Keterangan', 'Unit', 'Kode akun', 'Nama akun', 'Debit', 'Kredit'], j.flatMap((x) => x.lines.map((l) => [x.tx.tanggal, x.tx.nomor, LABEL_JENIS[x.tx.jenis], x.tx.keterangan, unitName(d, l.unitId), l.akun, l.nama, l.debit, l.kredit])), fname('jurnal') + '.csv');
  }
</script>

<div class="page">
  <h1>Laporan</h1>
  <div class="card">
    <div class="seg">
      <button class:on={preset === 'bulan'} onclick={() => (preset = 'bulan')}>Bulan</button>
      <button class:on={preset === 'semester'} onclick={() => (preset = 'semester')}>Semester</button>
      <button class:on={preset === 'tahun'} onclick={() => (preset = 'tahun')}>Tahun</button>
      <button class:on={preset === 'bebas'} onclick={() => (preset = 'bebas')}>Bebas</button>
    </div>
    <div class="grid-auto">
      {#if preset === 'bulan'}<input type="month" bind:value={bulan} />{/if}
      {#if preset === 'semester' || preset === 'tahun'}<input type="number" bind:value={tahun} />{/if}
      {#if preset === 'semester'}<select bind:value={semester}><option value={1}>Semester I (Jan–Jun)</option><option value={2}>Semester II (Jul–Des)</option></select>{/if}
      {#if preset === 'bebas'}<input type="date" bind:value={bebasDari} /><input type="date" bind:value={bebasSampai} />{/if}
      <select bind:value={scope}><option value="gabungan">Gabungan (semua unit)</option>{#each d.unit as u (u.id)}<option value={u.id}>{u.nama}</option>{/each}</select>
    </div>
  </div>

  <div class="grid-3">
    {#each LAP as l (l.id)}<button class="tile" class:on={lap === l.id} onclick={() => (lap = l.id)}><span class="ico">{l.ikon}</span>{l.nama}</button>{/each}
  </div>
  <details style="margin:10px 0">
    <summary class="muted">Detail Akuntan (jurnal, buku besar, neraca saldo)</summary>
    <div class="actions">{#each DETAIL as l (l.id)}<button class="ghost" class:sec={lap === l.id} onclick={() => (lap = l.id)}>{l.nama}</button>{/each}</div>
  </details>

  <div class="card">
    <div style="text-align:center;margin-bottom:8px">
      <b>{d.profil.nama}</b><br /><span class="small">{scopeName}</span><br />
      <b>{[...LAP, ...DETAIL].find((x) => x.id === lap)?.nama}</b><br />
      <span class="muted small">{lap === 'nr' || lap === 'ns' ? 'Per ' + tglIndo(per.to) : periodeTeks}</span>
    </div>
    {#if hasil.cek}<div class="notice err">{hasil.cek}</div>{/if}
    {#if hasil.rows.length}
      <ReportTable rows={hasil.rows} banding={lap === 'nr' && bandingAda} judulKolom={lap === 'nr' ? per.to.slice(0, 4) : 'Jumlah (Rp)'} judulBanding={banding.slice(0, 4)} />
    {:else if lap === 'calk'}
      {#each ck as s (s.judul)}
        <h3 style="margin-top:10px">{s.judul}</h3>
        {#each s.paragraf ?? [] as p, i (i)}<p class="small">{p}</p>{/each}
        {#if s.tabel?.baris.length}<div class="scroll-x"><table class="rpt"><thead><tr>{#each s.tabel.kepala as k (k)}<th>{k}</th>{/each}</tr></thead><tbody>{#each s.tabel.baris as r, i (i)}<tr>{#each r as c, j (j)}<td class:num={j > 0}>{c}</td>{/each}</tr>{/each}</tbody></table></div>{/if}
      {/each}
    {:else if ns}
      <div class="scroll-x"><table class="rpt"><thead><tr><th>Kode</th><th>Akun</th><th class="num">Debit</th><th class="num">Kredit</th></tr></thead><tbody>
        {#each ns.rows as r (r.kode)}<tr><td>{r.kode}</td><td>{r.nama}</td><td class="num">{r.debit ? rupiah(r.debit, false) : ''}</td><td class="num">{r.kredit ? rupiah(r.kredit, false) : ''}</td></tr>{/each}
        <tr class="total"><td></td><td>JUMLAH</td><td class="num">{rupiah(ns.totalDebit, false)}</td><td class="num">{rupiah(ns.totalKredit, false)}</td></tr>
      </tbody></table></div>
      <div class="notice" class:ok={ns.seimbang}>{ns.seimbang ? 'Seimbang ✓' : 'Tidak seimbang'}</div>
    {:else if lap === 'bb' && bb}
      <select bind:value={akunBB} style="margin-bottom:8px">{#each akunList as a (a.code)}<option value={a.code}>{a.code} {a.name}</option>{/each}</select>
      <div class="scroll-x"><table class="rpt"><thead><tr><th>Tanggal</th><th>Bukti</th><th>Keterangan</th><th class="num">Debit</th><th class="num">Kredit</th><th class="num">Saldo</th></tr></thead><tbody>
        <tr><td colspan="5">Saldo awal</td><td class="num">{rupiah(bb.awal, false)}</td></tr>
        {#each bb.rows as r, i (i)}<tr><td>{r.tanggal}</td><td>{r.nomor}</td><td>{r.keterangan}</td><td class="num">{r.debit ? rupiah(r.debit, false) : ''}</td><td class="num">{r.kredit ? rupiah(r.kredit, false) : ''}</td><td class="num">{rupiah(r.saldo, false)}</td></tr>{/each}
      </tbody></table></div>
    {:else if lap === 'kas'}
      <div class="scroll-x"><table class="rpt"><thead><tr><th>Tanggal</th><th>Bukti</th><th>Keterangan</th><th class="num">Masuk</th><th class="num">Keluar</th></tr></thead><tbody>
        {#each kasRows as r, i (i)}<tr><td>{r[0]}</td><td>{r[1]}</td><td>{r[2]}</td><td class="num">{r[3] ? rupiah(Number(r[3]), false) : ''}</td><td class="num">{r[4] ? rupiah(Number(r[4]), false) : ''}</td></tr>{/each}
      </tbody></table></div>
    {:else}
      {#if !jurnal.length}<p class="muted">Tidak ada jurnal pada periode ini.</p>{/if}
      <div class="scroll-x"><table class="rpt"><thead><tr><th>Tanggal</th><th>Bukti</th><th>Akun</th><th class="num">Debit</th><th class="num">Kredit</th></tr></thead><tbody>
        {#each jurnal as j (j.tx.id)}
          {#each j.lines as l, i (i)}<tr><td>{i ? '' : j.tx.tanggal}</td><td>{i ? '' : j.tx.nomor}</td><td style={l.kredit ? 'padding-left:24px' : ''}>{l.akun} {l.nama}</td><td class="num">{l.debit ? rupiah(l.debit, false) : ''}</td><td class="num">{l.kredit ? rupiah(l.kredit, false) : ''}</td></tr>{/each}
          <tr><td></td><td colspan="4" class="muted small">{j.tx.keterangan}</td></tr>
        {/each}
      </tbody></table></div>
    {/if}
  </div>

  <div class="card">
    <h3>Unduh & bagikan</h3>
    <div class="seg"><button class:on={ukuran === 'A4'} onclick={() => (ukuran = 'A4')}>Kertas A4</button><button class:on={ukuran === 'FOLIO'} onclick={() => (ukuran = 'FOLIO')}>Kertas F4/Folio</button></div>
    <div class="actions">
      <button onclick={pdfIni}>📄 PDF laporan ini</button>
      <button onclick={pdfPaket}>📚 PDF 5 laporan resmi</button>
      <button class="sec" onclick={excelPaket}>📊 Excel</button>
      <button class="sec" onclick={csvJurnal}>CSV jurnal</button>
    </div>
  </div>
</div>
