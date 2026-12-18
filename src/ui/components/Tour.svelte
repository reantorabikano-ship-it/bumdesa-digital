<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { LANGKAH_TUR, selesaiTur } from '../lib/tour.svelte';
  import { saatKembali } from '../lib/backbutton';
  import { portal } from '../lib/portal';

  // hanya langkah yang elemennya ada di layar
  const langkah = LANGKAH_TUR.filter((l) => document.querySelector(`[data-tour="${l.target}"]`)?.getClientRects().length);
  let i = $state(0);
  let kotak = $state({ x: 0, y: 0, w: 0, h: 0 });
  let kartu = $state('');
  let siap = $state(false);

  async function ukur() {
    const l = langkah[i];
    const el = l && (document.querySelector(`[data-tour="${l.target}"]`) as HTMLElement | null);
    if (!el) return;
    const fixed = getComputedStyle(el.closest('.tabbar') ?? el).position === 'fixed';
    if (!fixed) {
      const r0 = el.getBoundingClientRect();
      if (r0.top < 80 || r0.bottom > innerHeight - 220) { el.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 250)); }
    }
    await tick();
    const r = el.getBoundingClientRect();
    const pad = 6;
    kotak = { x: r.left - pad, y: r.top - pad, w: r.width + pad * 2, h: r.height + pad * 2 };
    const lebar = Math.min(340, innerWidth - 32);
    const left = Math.max(16, Math.min(r.left + r.width / 2 - lebar / 2, innerWidth - lebar - 16));
    const bawah = innerHeight - r.bottom;
    kartu = bawah > 220 ? `top:${r.bottom + 16}px;left:${left}px;width:${lebar}px` : `bottom:${innerHeight - r.top + 16}px;left:${left}px;width:${lebar}px`;
    siap = true;
  }
  function lanjut() { if (i < langkah.length - 1) { i++; ukur(); } else selesaiTur(); }
  function mundur() { if (i > 0) { i--; ukur(); } }

  onMount(() => {
    if (!langkah.length) { selesaiTur(); return; }
    window.scrollTo(0, 0);
    ukur();
    const ulang = () => ukur();
    addEventListener('resize', ulang);
    return () => removeEventListener('resize', ulang);
  });
  $effect(() => saatKembali(() => selesaiTur()));
</script>

{#if langkah.length}
  <div use:portal class="tur" class:siap>
    <div class="sorot" style="left:{kotak.x}px;top:{kotak.y}px;width:{kotak.w}px;height:{kotak.h}px"></div>
    {#key i}
      <div class="tur-kartu" style={kartu} role="dialog" aria-label={langkah[i].judul}>
        <div class="t-cap muted" style="font-weight:600;letter-spacing:0.02em">{i + 1} DARI {langkah.length}</div>
        <div class="t-head" style="margin-top:4px">{langkah[i].judul}</div>
        <p class="t-sub muted">{langkah[i].isi}</p>
        <div class="tur-aksi">
          <button class="link muted-link" onclick={selesaiTur}>Lewati</button>
          <span class="spacer"></span>
          {#if i > 0}<button class="btn plain kecil" onclick={mundur}>Kembali</button>{/if}
          <button class="btn kecil" onclick={lanjut}>{i < langkah.length - 1 ? 'Lanjut' : 'Selesai'}</button>
        </div>
      </div>
    {/key}
  </div>
{/if}

<style>
  .tur { position: fixed; inset: 0; z-index: 200; opacity: 0; transition: opacity 0.25s; }
  .tur.siap { opacity: 1; }
  .sorot {
    position: fixed; border-radius: 16px; pointer-events: none;
    box-shadow: 0 0 0 9999px rgba(0, 0, 0, 0.58), 0 0 0 2px rgba(255, 255, 255, 0.9);
    transition: left 0.35s var(--ease), top 0.35s var(--ease), width 0.35s var(--ease), height 0.35s var(--ease);
  }
  :global([data-theme='dark']) .sorot { box-shadow: 0 0 0 9999px rgba(0, 0, 0, 0.72), 0 0 0 2px rgba(255, 255, 255, 0.85); }
  .tur-kartu {
    position: fixed; background: var(--bg-pop); color: var(--label); border-radius: 18px; padding: 16px 16px 12px;
    box-shadow: var(--shadow-2); animation: popin 0.28s var(--ease);
  }
  .tur-kartu p { margin: 6px 0 0; line-height: 1.45; }
  .tur-aksi { display: flex; align-items: center; gap: 8px; margin-top: 14px; }
  .spacer { flex: 1; }
  .muted-link { color: var(--label-2); font-weight: 500; }
  .kecil { min-height: 36px; padding: 0 16px; font-size: 15px; border-radius: 18px; }
</style>
