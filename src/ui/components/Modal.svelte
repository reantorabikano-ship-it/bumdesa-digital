<script lang="ts">
  import type { Snippet } from 'svelte';
  let { title, onclose, children }: { title: string; onclose: () => void; children: Snippet } = $props();
</script>

<div class="modal-bg" role="presentation" onclick={(e) => e.target === e.currentTarget && onclose()}>
  <div class="modal" role="dialog" aria-modal="true" aria-label={title}>
    <div class="topbar">
      <h2 style="flex:1;margin:0">{title}</h2>
      <button class="back" aria-label="Tutup" onclick={onclose}>✕</button>
    </div>
    {@render children()}
  </div>
</div>
