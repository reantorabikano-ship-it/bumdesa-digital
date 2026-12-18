<script lang="ts">
  import Icon from './Icon.svelte';
  import Popover from './Popover.svelte';
  import { today } from '../../lib/engine/util';
  let {
    value = $bindable(), mode = 'date', id = undefined, pill = false, kosong = undefined, onchange = undefined,
  }: { value: string | undefined; mode?: 'date' | 'month'; id?: string; pill?: boolean; kosong?: string; onchange?: () => void } = $props();

  const BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const BLN3 = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const HARI = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
  const pad = (n: number) => String(n).padStart(2, '0');

  let open = $state(false);
  let btn = $state<HTMLButtonElement>();
  // posisi tampilan kalender
  let th = $state(0);
  let bl = $state(0);
  // tampilan: hari (kalender), bulan (12 bulan), tahun (daftar tahun)
  let lihat = $state<'hari' | 'bulan' | 'tahun'>('hari');
  const thIni = Number(today().slice(0, 4));
  const daftarTahun = Array.from({ length: thIni + 6 - 2000 }, (_, i) => 2000 + i);
  function gulirKeTahun(node: HTMLElement) {
    node.querySelector('.pilih')?.scrollIntoView({ block: 'center' });
  }

  const teks = $derived.by(() => {
    if (!value) return kosong ?? (mode === 'month' ? 'Pilih bulan' : 'Pilih tanggal');
    const [y, m, d] = value.split('-').map(Number);
    return mode === 'month' ? `${BLN[m - 1]} ${y}` : `${d} ${BLN3[m - 1]} ${y}`;
  });

  function buka() {
    const dasar = value || today();
    th = Number(dasar.slice(0, 4));
    bl = Number(dasar.slice(5, 7)) - 1;
    lihat = mode === 'month' ? 'bulan' : 'hari';
    open = true;
  }
  function set(v: string) {
    open = false;
    if (v === value) return;
    value = v;
    onchange?.();
  }
  function geser(n: number) {
    const t = bl + n;
    th += Math.floor(t / 12);
    bl = ((t % 12) + 12) % 12;
  }
  const sel = $derived.by(() => {
    const awal = (new Date(th, bl, 1).getDay() + 6) % 7; // Senin = 0
    const jml = new Date(th, bl + 1, 0).getDate();
    const out: (number | null)[] = Array(awal).fill(null);
    for (let i = 1; i <= jml; i++) out.push(i);
    while (out.length % 7) out.push(null);
    return out;
  });
  const hariIni = today();
</script>

<button bind:this={btn} {id} type="button" class={pill ? 'pill' : 'date-chip'} class:on={pill && !!value} class:kosong={!value && !pill} onclick={buka} aria-haspopup="dialog">
  {#if pill}<Icon name="calendar" size={15} />{/if}<span class="ell">{teks}</span>{#if pill}<Icon name="chevron-down" size={14} />{/if}
</button>

{#if open && btn}
  <Popover anchor={btn} onclose={() => (open = false)} width={mode === 'month' ? 300 : 320}>
    <div class="cal">
      <div class="cal-head">
        <button type="button" class="cal-title" class:buka={lihat === 'tahun'} onclick={() => (lihat = lihat === 'tahun' ? (mode === 'month' ? 'bulan' : 'hari') : 'tahun')} aria-label="Pilih tahun">
          {lihat === 'hari' ? `${BLN[bl]} ${th}` : th}<Icon name="chevron-right" size={18} stroke={2.4} />
        </button>
        {#if lihat !== 'tahun'}
          <button type="button" class="cal-nav" aria-label="Sebelumnya" onclick={() => (lihat === 'bulan' ? th-- : geser(-1))}><Icon name="chevron-left" size={22} stroke={2.2} /></button>
          <button type="button" class="cal-nav" aria-label="Berikutnya" onclick={() => (lihat === 'bulan' ? th++ : geser(1))}><Icon name="chevron-right" size={22} stroke={2.2} /></button>
        {/if}
      </div>
      {#if lihat === 'tahun'}
        <div class="cal-years" use:gulirKeTahun>
          {#each daftarTahun as y (y)}
            <button type="button" class="cal-m" class:pilih={y === th} class:kini={y === thIni} onclick={() => { th = y; lihat = 'bulan'; }}>{y}</button>
          {/each}
        </div>
      {:else if lihat === 'bulan'}
        <div class="cal-months">
          {#each BLN3 as b, i (b)}
            {@const v = `${th}-${pad(i + 1)}`}
            {#if mode === 'month'}
              <button type="button" class="cal-m" class:pilih={v === value} class:kini={v === hariIni.slice(0, 7)} onclick={() => set(v)}>{b}</button>
            {:else}
              <button type="button" class="cal-m" class:pilih={v === value?.slice(0, 7)} class:kini={v === hariIni.slice(0, 7)} onclick={() => { bl = i; lihat = 'hari'; }}>{b}</button>
            {/if}
          {/each}
        </div>
      {:else}
        <div class="cal-grid">
          {#each HARI as h (h)}<div class="cal-dow">{h}</div>{/each}
          {#each sel as d, i (i)}
            {#if d}
              {@const v = `${th}-${pad(bl + 1)}-${pad(d)}`}
              <button type="button" class="cal-d" class:pilih={v === value} class:kini={v === hariIni} onclick={() => set(v)}>{d}</button>
            {:else}<span></span>{/if}
          {/each}
        </div>
      {/if}
      <div class="cal-foot">
        {#if kosong !== undefined}<button type="button" class="link" onclick={() => set('')}>{kosong}</button>{:else}<span></span>{/if}
        <button type="button" class="link strong" onclick={() => set(mode === 'month' ? hariIni.slice(0, 7) : hariIni)}>{mode === 'month' ? 'Bulan ini' : 'Hari ini'}</button>
      </div>
    </div>
  </Popover>
{/if}
