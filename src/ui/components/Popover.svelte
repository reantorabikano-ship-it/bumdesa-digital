<script lang="ts">
  import type { Snippet } from 'svelte';
  import { onMount } from 'svelte';
  import { portal } from '../lib/portal';
  let { anchor, onclose, children, width = 260 }: { anchor: HTMLElement; onclose: () => void; children: Snippet; width?: number } = $props();
  let pos = $state('');
  let asal = $state('top right');

  function hitung() {
    const r = anchor.getBoundingClientRect();
    const vw = window.innerWidth, vh = window.innerHeight;
    const atas = 48;
    const w = Math.min(width, vw - 24);
    const left = Math.max(12, Math.min(r.right - w, vw - w - 12));
    const bawah = vh - r.bottom - 16, ruangAtas = r.top - 16 - atas;
    if (bawah >= 320 || bawah >= ruangAtas) {
      pos = `left:${left}px;top:${r.bottom + 6}px;width:${w}px;max-height:${Math.max(160, bawah)}px`;
      asal = 'top right';
    } else {
      pos = `left:${left}px;bottom:${vh - r.top + 6}px;width:${w}px;max-height:${Math.max(160, ruangAtas)}px`;
      asal = 'bottom right';
    }
  }
  onMount(() => {
    hitung();
    const tutup = (e: KeyboardEvent) => e.key === 'Escape' && onclose();
    window.addEventListener('resize', hitung);
    window.addEventListener('keydown', tutup);
    return () => { window.removeEventListener('resize', hitung); window.removeEventListener('keydown', tutup); };
  });
</script>

<div use:portal>
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="pop-bg" onclick={onclose}></div>
  <div class="pop" role="dialog" style={pos} style:transform-origin={asal}>{@render children()}</div>
</div>
