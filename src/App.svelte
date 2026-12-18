<script lang="ts">
  import { onMount } from 'svelte';
  import { app, load } from './lib/data/store.svelte';
  import { nav, go, type Tab } from './ui/nav.svelte';
  import Wizard from './ui/screens/Wizard.svelte';
  import Beranda from './ui/screens/Beranda.svelte';
  import Catat from './ui/screens/Catat.svelte';
  import Laporan from './ui/screens/Laporan.svelte';
  import Lainnya from './ui/screens/Lainnya.svelte';
  import Kunci from './ui/screens/Kunci.svelte';
  import Sub from './ui/screens/Sub.svelte';

  onMount(load);

  const tabs: { id: Tab; label: string; ico: string }[] = [
    { id: 'beranda', label: 'Beranda', ico: '🏠' },
    { id: 'catat', label: 'Catat', ico: '➕' },
    { id: 'laporan', label: 'Laporan', ico: '📊' },
    { id: 'lainnya', label: 'Lainnya', ico: '☰' },
  ];
</script>

{#if !app.loaded}
  <div class="page"><p class="muted">Memuat data…</p></div>
{:else if !app.unlocked}
  <Kunci />
{:else if !app.data.siap}
  <Wizard />
{:else}
  <div class="shell">
    <nav class="rail" aria-label="Menu utama">
      <div class="brand">BUM Desa<br /><b>Digital</b></div>
      {#each tabs as t (t.id)}
        <button class="navbtn" class:on={nav.tab === t.id} onclick={() => go(t.id)}>
          <span class="ico">{t.ico}</span><span>{t.label}</span>
        </button>
      {/each}
    </nav>
    <main>
      {#key nav.rev}
      {#if nav.stack.length}
        <Sub />
      {:else if nav.tab === 'beranda'}
        <Beranda />
      {:else if nav.tab === 'catat'}
        <Catat />
      {:else if nav.tab === 'laporan'}
        <Laporan />
      {:else}
        <Lainnya />
      {/if}
      {/key}
    </main>
  </div>
{/if}

{#if app.toast}<div class="toast" role="status">{app.toast}</div>{/if}

<style>
  .shell { min-height: 100vh; }
  .rail {
    position: fixed; left: 0; right: 0; bottom: 0; height: calc(var(--nav-h) + env(safe-area-inset-bottom));
    padding-bottom: env(safe-area-inset-bottom); background: var(--kartu); border-top: 1px solid var(--garis);
    display: flex; z-index: 30;
  }
  .brand { display: none; }
  .navbtn {
    flex: 1; background: none; color: var(--teks-2); flex-direction: column; gap: 2px; border-radius: 0; font-size: 0.78rem; min-height: var(--nav-h); padding: 6px;
  }
  .navbtn .ico { font-size: 1.35rem; }
  .navbtn.on { color: var(--hijau); }
  /* tablet & layar lebar: menu di samping */
  @media (min-width: 840px) {
    .rail { top: 0; right: auto; width: 112px; height: 100vh; flex-direction: column; border-top: 0; border-right: 1px solid var(--garis); padding-top: 16px; }
    .brand { display: block; text-align: center; color: var(--hijau); font-size: 0.85rem; margin-bottom: 16px; }
    .navbtn { flex: 0 0 auto; min-height: 76px; }
    main { margin-left: 112px; }
    :global(.page) { padding-bottom: 32px !important; }
    :global(.fab) { bottom: 24px !important; }
    :global(.toast) { bottom: 24px !important; }
  }
</style>
