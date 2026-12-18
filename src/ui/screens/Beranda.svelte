<script lang="ts">
  import { app } from '../../lib/data/store.svelte';
  import { labaRugi, saldoKas } from '../../lib/engine/reports';
  import { tagihanTerbuka } from '../../lib/engine/piutang';
  import { addMonths, endOfMonth, namaBulan, rupiah, today, ym, tglIndo } from '../../lib/engine/util';
  import { go, push } from '../nav.svelte';
  import RiwayatList from '../components/RiwayatList.svelte';

  const d = $derived(app.data);
  let scope = $state('gabungan');
  const kas = $derived(saldoKas(d));
  const total = $derived(kas.reduce((s, k) => s + k.saldo, 0));
  const bulanIni = ym(today());
  const lrBulan = $derived(labaRugi(d, { from: `${bulanIni}-01`, to: endOfMonth(bulanIni), scope }));
  const grafik = $derived(
    Array.from({ length: 6 }, (_, i) => {
      const m = addMonths(bulanIni, i - 5);
      const lr = labaRugi(d, { from: `${m}-01`, to: endOfMonth(m), scope });
      return { m, masuk: lr.pendapatan + Math.max(0, lr.lainLain), keluar: lr.hpp + lr.beban };
    }),
  );
  const maxG = $derived(Math.max(1, ...grafik.flatMap((g) => [g.masuk, g.keluar])));

  const pengingat = $derived.by(() => {
    const out: { teks: string; aksi?: () => void }[] = [];
    const t = today();
    const jt = tagihanTerbuka(d, '1.1.03.01', t).filter((x) => x.jatuhTempo <= t);
    if (jt.length) out.push({ teks: `${jt.length} piutang sudah jatuh tempo (${rupiah(jt.reduce((s, x) => s + x.sisa, 0))})`, aksi: () => push('piutang') });
    const ut = tagihanTerbuka(d, '2.1.01.01', t).filter((x) => x.jatuhTempo <= t);
    if (ut.length) out.push({ teks: `${ut.length} utang sudah jatuh tempo`, aksi: () => push('piutang') });
    const lalu = addMonths(bulanIni, -1);
    if (lalu >= ym(d.mulaiPembukuan) && !d.bulanDitutup.includes(lalu)) out.push({ teks: `Bulan ${namaBulan(Number(lalu.slice(5)))} belum ditutup`, aksi: () => push('akhir-periode') });
    if (!d.cadanganTerakhir || Date.now() - Date.parse(d.cadanganTerakhir) > 7 * 86400000) out.push({ teks: 'Sudah lebih dari 7 hari belum membuat cadangan data', aksi: () => push('cadangan') });
    if (!d.aturan.length) out.push({ teks: 'Aturan AD/ART (pembagian laba) belum diisi', aksi: () => push('aturan') });
    if (kas.some((k) => k.saldo < 0)) out.push({ teks: 'Ada saldo kas minus — periksa pencatatan' });
    return out;
  });
</script>

<div class="page">
  <div class="topbar"><h1>{d.profil.nama || 'BUM Desa'}</h1></div>

  <select bind:value={scope} style="margin-bottom:12px">
    <option value="gabungan">Semua unit (gabungan)</option>
    {#each d.unit as u (u.id)}<option value={u.id}>{u.nama}</option>{/each}
  </select>

  <div class="grid-auto">
    <div class="card hero">
      <div class="muted">Total uang hari ini</div>
      <div style="font-size:2rem;font-weight:800">{rupiah(total)}</div>
      <div class="small" style="margin-top:8px">
        {#each kas as k (k.id)}<div style="display:flex;justify-content:space-between"><span>{k.nama}</span><span>{rupiah(k.saldo)}</span></div>{/each}
      </div>
    </div>
    <div class="card">
      <h3>{namaBulan(Number(bulanIni.slice(5)))} {bulanIni.slice(0, 4)}</h3>
      <div class="grid-2">
        <div class="muted">Pendapatan</div><div class="num pos">{rupiah(lrBulan.pendapatan)}</div>
        <div class="muted">HPP + beban</div><div class="num neg">{rupiah(lrBulan.hpp + lrBulan.beban)}</div>
        <div class="muted">Lain-lain</div><div class="num">{rupiah(lrBulan.lainLain)}</div>
        <div><b>Laba (rugi) sementara</b></div><div class="num" class:pos={lrBulan.labaSebelumBagiHasil >= 0} class:neg={lrBulan.labaSebelumBagiHasil < 0}><b>{rupiah(lrBulan.labaSebelumBagiHasil)}</b></div>
      </div>
    </div>
  </div>

  {#if pengingat.length}
    <div class="card">
      <h3>Pengingat</h3>
      <ul class="list">
        {#each pengingat as p, i (i)}<li onclick={p.aksi} role="button" tabindex="0" onkeydown={(e) => e.key === 'Enter' && p.aksi?.()}><span>🔔</span><span class="grow">{p.teks}</span>{#if p.aksi}<span>›</span>{/if}</li>{/each}
      </ul>
    </div>
  {/if}

  <div class="card">
    <h3>6 bulan terakhir</h3>
    <svg viewBox="0 0 360 150" width="100%" role="img" aria-label="Grafik pendapatan dan beban 6 bulan">
      {#each grafik as g, i (g.m)}
        <rect x={12 + i * 58} y={120 - (g.masuk / maxG) * 100} width="20" height={(g.masuk / maxG) * 100} rx="3" fill="var(--hijau-2)" />
        <rect x={34 + i * 58} y={120 - (g.keluar / maxG) * 100} width="20" height={(g.keluar / maxG) * 100} rx="3" fill="#d9534f" opacity="0.8" />
        <text x={33 + i * 58} y="138" text-anchor="middle" font-size="11" fill="var(--teks-2)">{namaBulan(Number(g.m.slice(5))).slice(0, 3)}</text>
      {/each}
    </svg>
    <div class="small"><span style="color:var(--hijau-2)">■</span> Pendapatan &nbsp; <span style="color:#d9534f">■</span> HPP + beban</div>
  </div>

  <div class="card">
    <div class="topbar" style="margin:0 0 4px"><h3 style="flex:1;margin:0">Transaksi terakhir</h3><button class="ghost" onclick={() => push('riwayat')}>Semua</button></div>
    <RiwayatList limit={8} {scope} />
  </div>
  <p class="muted small">Mulai pembukuan {tglIndo(d.mulaiPembukuan)}. {d.terkunciSampai ? 'Terkunci s.d. ' + tglIndo(d.terkunciSampai) + '.' : ''}</p>
</div>
<button class="fab" aria-label="Catat transaksi" onclick={() => go('catat')}>+</button>
