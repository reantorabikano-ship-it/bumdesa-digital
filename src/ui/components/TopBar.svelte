<script lang="ts">
  import type { Snippet } from 'svelte';
  import { back } from '../nav.svelte';
  let { title, canBack = true, right }: { title: string; canBack?: boolean; right?: Snippet } = $props();
</script>

<div class="topbar">
  {#if canBack}<button class="back" aria-label="Kembali" onclick={back}>←</button>{/if}
  <h1>{title}</h1>
  {#if right}{@render right()}{/if}
</div>
