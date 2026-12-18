<script lang="ts">
  import type { Snippet } from 'svelte';
  import { onMount } from 'svelte';
  import { back } from '../nav.svelte';
  import { saatKembali } from '../lib/backbutton';
  import Icon from './Icon.svelte';
  let { title, canBack = true, onback, right, large = false }: { title: string; canBack?: boolean; onback?: () => void; right?: Snippet; large?: boolean } = $props();
  let scrolled = $state(false);
  // tombol kembali khusus (mis. langkah di dalam satu layar) juga dipakai tombol kembali HP
  $effect(() => { if (canBack && onback) return saatKembali(() => onback()); });
  onMount(() => {
    const f = () => (scrolled = window.scrollY > (large ? 44 : 4));
    f();
    window.addEventListener('scroll', f, { passive: true });
    return () => window.removeEventListener('scroll', f);
  });
</script>

<header class="navbar" class:scrolled>
  <div class="navbar-in">
    <div class="navbar-left">
      {#if canBack}<button class="nav-back" onclick={() => (onback ? onback() : back())} aria-label="Kembali"><Icon name="chevron-left" size={28} stroke={2.2} />{#if title.length <= 16}<span>Kembali</span>{/if}</button>{/if}
    </div>
    <div class="navbar-title" style:opacity={large && !scrolled ? 0 : 1}>{title}</div>
    <div class="navbar-right">{#if right}{@render right()}{/if}</div>
  </div>
</header>
{#if large}<h1 class="t-large page-title-lg">{title}</h1>{/if}
