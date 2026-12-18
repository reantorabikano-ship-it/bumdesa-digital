<script lang="ts">
  import { onMount } from 'svelte';
  import { initTombolKembali } from './ui/lib/backbutton';
  import Tour from './ui/components/Tour.svelte';
  import { tur, mulaiTur, turPernahSelesai } from './ui/lib/tour.svelte';
  import { app, load } from './lib/data/store.svelte';
  import { nav, go, type Tab } from './ui/nav.svelte';
  import { initTema } from './ui/lib/theme.svelte';
  import Wizard from './ui/screens/Wizard.svelte';
  import Beranda from './ui/screens/Beranda.svelte';
  import Catat from './ui/screens/Catat.svelte';
  import Laporan from './ui/screens/Laporan.svelte';
  import Lainnya from './ui/screens/Lainnya.svelte';
  import Kunci from './ui/screens/Kunci.svelte';
  import Sub from './ui/screens/Sub.svelte';
  import Icon from './ui/components/Icon.svelte';
  import DialogHost from './ui/components/DialogHost.svelte';

  onMount(() => {
    initTema();
    initTombolKembali();
    load();
    // Saat kembali dari aplikasi lain, buang pilihan teks yang tersisa agar bilah Salin/Bagikan tidak muncul.
    const bersih = () => { if (document.visibilityState === 'visible') window.getSelection()?.removeAllRanges(); };
    document.addEventListener('visibilitychange', bersih);
    return () => document.removeEventListener('visibilitychange', bersih);
  });

  // tur panduan otomatis sekali, setelah pengaturan awal selesai
  let turDijadwalkan = false;
  $effect(() => {
    if (app.loaded && app.unlocked && app.data.siap && !turDijadwalkan && !turPernahSelesai()) {
      turDijadwalkan = true;
      setTimeout(() => { if (nav.tab === 'beranda' && !nav.stack.length) mulaiTur(); }, 700);
    }
  });

  const tabs: { id: Tab; label: string; ico: string }[] = [
    { id: 'beranda', label: 'Beranda', ico: 'house' },
    { id: 'catat', label: 'Catat', ico: 'circle-plus' },
    { id: 'laporan', label: 'Laporan', ico: 'chart-column-big' },
    { id: 'lainnya', label: 'Lainnya', ico: 'grid-2x2' },
  ];
</script>

{#if !app.loaded}
  <div class="splash"></div>
{:else if !app.unlocked}
  <Kunci />
{:else if !app.data.siap}
  <Wizard />
{:else}
  <div class="shell">
    <nav class="tabbar" aria-label="Menu utama">
      <div class="brand">
        <img src="./icon.png" alt="" width="30" height="30" />
        <div><div class="t-head">BUM Desa Digital</div><div class="t-cap muted ellipsis">{app.data.profil.nama}</div></div>
      </div>
      {#each tabs as t (t.id)}
        <button class="tab" data-tour="tab-{t.id}" class:on={nav.tab === t.id} onclick={() => go(t.id)} aria-current={nav.tab === t.id ? 'page' : undefined}>
          <Icon name={t.ico} size={24} stroke={nav.tab === t.id ? 2.1 : 1.7} />
          <span>{t.label}</span>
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

{#if tur.aktif && app.data.siap && app.unlocked}<Tour />{/if}
{#if app.toast}<div class="toast" role="status">{app.toast}</div>{/if}
<DialogHost />

<style>
  .splash { min-height: 100vh; background: var(--bg); }
  .tabbar {
    position: fixed; left: 0; right: 0; bottom: 0; z-index: 40;
    height: calc(var(--tab-h) + env(safe-area-inset-bottom)); padding-bottom: env(safe-area-inset-bottom);
    display: flex; background: var(--bg-blur); border-top: 0.5px solid var(--sep);
    -webkit-backdrop-filter: saturate(180%) blur(20px); backdrop-filter: saturate(180%) blur(20px);
  }
  .brand { display: none; }
  .tab {
    flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px;
    background: none; border: 0; color: var(--gray); font-size: 10.5px; font-weight: 500; letter-spacing: 0; cursor: pointer; padding: 4px 0 2px;
  }
  .tab.on { color: var(--accent); }
  .tab:active { opacity: 0.6; }

  /* tablet & layar lebar: bilah samping seperti iPadOS */
  @media (min-width: 840px) {
    .tabbar {
      top: 0; right: auto; width: var(--side-w); height: 100vh; flex-direction: column; gap: 2px;
      padding: calc(20px + env(safe-area-inset-top)) 12px 20px; border-top: 0; border-right: 0.5px solid var(--sep);
      background: var(--bg-2);
    }
    :global([data-theme='light']) .tabbar { background: #f7f7f9; }
    .brand { display: flex; align-items: center; gap: 10px; padding: 0 8px 18px; }
    .brand img { border-radius: 7px; }
    .brand > div { min-width: 0; }
    .tab { flex: none; flex-direction: row; justify-content: flex-start; gap: 12px; padding: 0 12px; min-height: 44px; border-radius: 10px; font-size: 16px; color: var(--label); }
    .tab :global(.ico) { color: var(--accent); }
    .tab.on { background: var(--accent); color: var(--on-accent); font-weight: 600; }
    .tab.on :global(.ico) { color: var(--on-accent); }
    main { margin-left: var(--side-w); }
    :global(.page) { padding-bottom: 48px !important; }
    :global(.navbar) { margin-left: calc(-1 * var(--pad)); }
  }
</style>
