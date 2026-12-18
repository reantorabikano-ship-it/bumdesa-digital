<script lang="ts">
  import { dialog } from '../lib/dialog.svelte';
  import { saatKembali } from '../lib/backbutton';
  let nilai = $state('');
  let el = $state<HTMLInputElement>();
  $effect(() => {
    if (dialog.buka?.input) { nilai = dialog.buka.input.nilai ?? ''; queueMicrotask(() => el?.focus()); }
  });
  const d = $derived(dialog.buka);
  function ok() { d?.selesai(d.input ? nilai : true); }
  function batal() { d?.selesai(d?.input ? null : false); }
  $effect(() => { if (d) return saatKembali(() => (d.info ? ok() : batal())); });
</script>

{#if d}
  <div class="alert-bg" role="presentation">
    <div class="alert" role="alertdialog" aria-modal="true" aria-label={d.judul}>
      <div class="alert-body">
        <div class="alert-title">{d.judul}</div>
        {#if d.pesan}<div class="alert-msg">{d.pesan}</div>{/if}
        {#if d.input}
          <input bind:this={el} bind:value={nilai} type={d.input.sandi ? 'password' : 'text'} inputmode={d.input.angka ? 'numeric' : 'text'} placeholder={d.input.placeholder ?? ''} onkeydown={(e) => e.key === 'Enter' && ok()} />
        {/if}
      </div>
      <div class="alert-actions" class:single={d.info}>
        {#if !d.info}<button class="alert-btn" onclick={batal}>{d.batal ?? 'Batal'}</button>{/if}
        <button class="alert-btn strong" class:danger={d.bahaya} onclick={ok}>{d.ok ?? 'OK'}</button>
      </div>
    </div>
  </div>
{/if}
