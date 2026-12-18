<script lang="ts">
  import type { Snippet } from 'svelte';
  import { saatKembali } from '../lib/backbutton';
  let { title, onclose, children, aksi }: { title: string; onclose: () => void; children: Snippet; aksi?: Snippet } = $props();
  $effect(() => saatKembali(() => onclose()));
</script>

<div class="sheet-bg" role="presentation" onclick={(e) => e.target === e.currentTarget && onclose()}>
  <div class="sheet" role="dialog" aria-modal="true" aria-label={title}>
    <div class="grabber"></div>
    <div class="sheet-head">
      <button class="nav-btn" style="justify-self:start" onclick={onclose}>Batal</button>
      <div class="t-head">{title}</div>
      <div style="justify-self:end">{#if aksi}{@render aksi()}{/if}</div>
    </div>
    {@render children()}
  </div>
</div>
