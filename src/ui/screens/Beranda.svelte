<script lang="ts">
  import { app } from '../../lib/data/store.svelte';
  import { labaRugi, saldoKas } from '../../lib/engine/reports';
  import { tagihanTerbuka } from '../../lib/engine/piutang';
  import { addMonths, endOfMonth, namaBulan, rupiah, today, ym, tglIndo } from '../../lib/engine/util';
  import { catat, push } from '../nav.svelte';
  import RiwayatList from '../components/RiwayatList.svelte';
  import Icon from '../components/Icon.svelte';
  import IconBox from '../components/IconBox.svelte';
  import Select from '../components/Select.svelte';

  const d = $derived(app.data);
  let scope = $state('gabungan');
  const rp = (n: number) => rupiah(n).replace('Rp', 'Rp ');
  const kas = $derived(saldoKas(d));
  const total = $derived(kas.reduce((s, k) => s + k.saldo, 0));
  const tgl = today();
  const bulanIni = ym(tgl);
  const hariIni = $derived(`${['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'][new Date(tgl + 'T00:00:00').getDay()]}, ${tglIndo(tgl)}`);
  const lrBulan = $derived(labaRugi(d, { from: `${bulanIni}-01`, to: endOfMonth(bulanIni), scope }));
  const masukBulan = $derived(lrBulan.pendapatan + Math.max(0, lrBulan.lainLain));
  const keluarBulan = $derived(lrBulan.hpp + lrBulan.beban + Math.max(0, -lrBulan.lainLain));
  const grafik = $derived(
    Array.from({ length: 6 }, (_, i) => {
      const m = addMonths(bulanIni, i - 5);
      const lr = labaRugi(d, { from: `${m}-01`, to: endOfMonth(m), scope });
      return { m, masuk: lr.pendapatan + Math.max(0, lr.lainLain), keluar: lr.hpp + lr.beban + Math.max(0, -lr.lainLain) };
    }),
  );
  const maxG = $derived(Math.max(1, ...grafik.flatMap((g) => [g.masuk, g.keluar])));
  const scopeOpts = $derived([{ v: 'gabungan', l: 'Semua unit' }, ...d.unit.filter((u) => u.aktif).map((u) => ({ v: u.id, l: u.nama }))]);

  const pengingat = $derived.by(() => {
    const out: { teks: string; ikon: string; tone: 'orange' | 'red' | 'blue' | 'indigo'; aksi?: () => void }[] = [];
    const jt = tagihanTerbuka(d, '1.1.03.01', tgl).filter((x) => x.jatuhTempo <= tgl);
    if (jt.length) out.push({ teks: `${jt.length} piutang jatuh tempo · ${rp(jt.reduce((s, x) => s + x.sisa, 0))}`, ikon: 'handshake', tone: 'orange', aksi: () => push('piutang') });
    const ut = tagihanTerbuka(d, '2.1.01.01', tgl).filter((x) => x.jatuhTempo <= tgl);
    if (ut.length) out.push({ teks: `${ut.length} utang sudah jatuh tempo`, ikon: 'clipboard-list', tone: 'red', aksi: () => push('piutang') });
    const belum: string[] = [];
    for (let m = ym(d.mulaiPembukuan); m < bulanIni; m = addMonths(m, 1)) if (!d.bulanDitutup.includes(m)) belum.push(m);
    const nb = (m: string) => `${namaBulan(Number(m.slice(5)))} ${m.slice(0, 4)}`;
    if (belum.length === 1) out.push({ teks: `Tutup buku bulan ${nb(belum[0])}`, ikon: 'calendar-check', tone: 'blue', aksi: () => push('akhir-periode') });
    else if (belum.length > 1) out.push({ teks: `${belum.length} bulan belum ditutup, mulai ${nb(belum[0])}`, ikon: 'calendar-check', tone: 'blue', aksi: () => push('akhir-periode') });
    if (!d.cadanganTerakhir || Date.now() - Date.parse(d.cadanganTerakhir) > 7 * 86400000) out.push({ teks: 'Buat cadangan data minggu ini', ikon: 'archive', tone: 'indigo', aksi: () => push('cadangan') });
    if (!d.aturan.length) out.push({ teks: 'Isi Aturan AD/ART pembagian laba', ikon: 'scroll-text', tone: 'indigo', aksi: () => push('aturan') });
    if (kas.some((k) => k.saldo < 0)) out.push({ teks: 'Ada saldo kas minus, periksa catatan', ikon: 'triangle-alert', tone: 'red', aksi: () => push('riwayat') });
    return out;
  });
</script>

<div class="page wide">
  <div class="page-head">
    <div style="flex:1;min-width:0">
      <div class="t-foot muted" style="font-weight:600;text-transform:uppercase;letter-spacing:.02em">{hariIni}</div>
      <h1 class="t-large">{d.profil.nama || 'BUM Desa'}</h1>
    </div>
  </div>

  <div class="cols-2">
    <div>
      <div class="section">
        <div class="card" data-tour="saldo">
          <div class="stat-label">Saldo kas & bank</div>
          <div class="stat-value" class:neg={total < 0}>{rp(total)}</div>
          {#if kas.length > 1}
            <div class="kas">
              {#each kas as k (k.id)}<div class="kas-row"><span class="muted ellipsis">{k.nama}</span><span class="num" class:neg={k.saldo < 0}>{rp(k.saldo)}</span></div>{/each}
            </div>
          {/if}
          <div class="btn-row" style="margin-top:16px" data-tour="catat-cepat">
            <button class="btn tinted in" onclick={() => catat('masuk')}><Icon name="arrow-down-left" size={20} stroke={2.2} />Uang masuk</button>
            <button class="btn tinted out" onclick={() => catat('keluar')}><Icon name="arrow-up-right" size={20} stroke={2.2} />Uang keluar</button>
          </div>
        </div>
      </div>

      {#if pengingat.length}
        <div class="section" data-tour="perhatian">
          <div class="section-head">Perlu perhatian</div>
          <div class="group ic">
            {#each pengingat as p, i (i)}
              <button class="row tap" onclick={p.aksi}><IconBox name={p.ikon} tone={p.tone} /><span class="main title wrap">{p.teks}</span><Icon name="chevron-right" size={18} class="chev" /></button>
            {/each}
          </div>
        </div>
      {/if}
    </div>

    <div>
      <div class="section">
        <div class="section-head">
          <span>{namaBulan(Number(bulanIni.slice(5)))} {bulanIni.slice(0, 4)}</span><span class="spacer"></span>
          {#if d.unit.length > 1}<span class="scope"><Select bind:value={scope} options={scopeOpts} /></span>{/if}
        </div>
        <div class="card">
          <div class="metrics">
            <div><div class="stat-label">Masuk</div><div class="stat-value md pos">{rp(masukBulan)}</div></div>
            <div><div class="stat-label">Keluar</div><div class="stat-value md">{rp(keluarBulan)}</div></div>
          </div>
          <div class="laba">
            <span class="muted">Laba (rugi) sementara</span>
            <b class="num" class:pos={lrBulan.labaSebelumBagiHasil > 0} class:neg={lrBulan.labaSebelumBagiHasil < 0}>{rp(lrBulan.labaSebelumBagiHasil)}</b>
          </div>
          <svg class="chart" viewBox="0 0 330 128" role="img" aria-label="Grafik uang masuk dan keluar enam bulan terakhir">
            {#each [0, 0.5, 1] as g (g)}<line x1="0" x2="330" y1={8 + (1 - g) * 96} y2={8 + (1 - g) * 96} class="gl" />{/each}
            {#each grafik as g, i (g.m)}
              {@const hm = Math.max(g.masuk ? 3 : 0, (g.masuk / maxG) * 96)}
              {@const hk = Math.max(g.keluar ? 3 : 0, (g.keluar / maxG) * 96)}
              <rect x={14 + i * 54} y={104 - hm} width="12" height={hm} rx="3" class="bm" />
              <rect x={30 + i * 54} y={104 - hk} width="12" height={hk} rx="3" class="bk" />
              <text x={28 + i * 54} y="122" text-anchor="middle" class="lbl" class:now={i === 5}>{namaBulan(Number(g.m.slice(5))).slice(0, 3)}</text>
            {/each}
          </svg>
          <div class="legend t-cap muted"><span><i class="dot bm"></i>Masuk</span><span><i class="dot bk"></i>Keluar</span></div>
        </div>
      </div>
    </div>
  </div>

  <div class="section">
    <div class="section-head"><span>Transaksi terakhir</span><span class="spacer"></span><button class="link t-sub" onclick={() => push('riwayat')}>Lihat semua</button></div>
    <RiwayatList limit={6} {scope} />
    <div class="section-foot">Pembukuan dimulai {tglIndo(d.mulaiPembukuan)}{d.terkunciSampai ? ` · terkunci sampai ${tglIndo(d.terkunciSampai)}` : ''}.</div>
  </div>
</div>

<style>
  .kas { margin-top: 14px; border-top: 0.5px solid var(--sep); }
  .kas-row { display: flex; justify-content: space-between; gap: 12px; padding: 9px 0 0; font-size: 15px; }
  .btn.in { color: var(--green); background: rgba(52, 168, 83, 0.12); }
  .btn.out { color: var(--red); background: rgba(229, 72, 77, 0.1); }
  .btn.in, .btn.out { min-height: 46px; font-size: 16px; padding: 0 10px; }
  .metrics { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  .laba { display: flex; justify-content: space-between; gap: 8px; padding: 12px 0; margin-top: 12px; border-top: 0.5px solid var(--sep); border-bottom: 0.5px solid var(--sep); font-size: 15px; }
  .chart { width: 100%; height: auto; margin-top: 14px; display: block; }
  .chart .gl { stroke: var(--sep); stroke-width: 0.5; }
  .chart .bm, .legend .bm { fill: var(--accent); background: var(--accent); }
  .chart .bk, .legend .bk { fill: var(--label-3); background: var(--label-3); }
  .chart .lbl { font-size: 11px; fill: var(--label-2); font-family: var(--font); }
  .chart .lbl.now { fill: var(--label); font-weight: 600; }
  .legend { display: flex; gap: 16px; margin-top: 6px; }
  .legend .dot { display: inline-block; width: 8px; height: 8px; border-radius: 2px; margin-right: 6px; }
  .scope { text-transform: none; letter-spacing: 0; font-size: 15px; display: flex; min-width: 0; max-width: 60%; }
  .scope :global(select) { border: 0; background: none; color: var(--accent); font-weight: 500; font-size: 15px; padding-right: 20px; text-align: right; text-align-last: right; }
  .scope :global(.ico) { color: var(--accent) !important; }
</style>
