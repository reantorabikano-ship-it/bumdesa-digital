<script lang="ts">
  import Icon from './Icon.svelte';
  import Popover from './Popover.svelte';
  let {
    value = $bindable(), options, id = undefined, onchange = undefined, pill = false, label = undefined,
  }: { value: string | number; options: { v: string | number; l: string }[]; id?: string; onchange?: () => void; pill?: boolean; label?: string } = $props();
  let open = $state(false);
  let btn = $state<HTMLButtonElement>();
  const teks = $derived(options.find((o) => o.v === value)?.l ?? '');
  function pilih(v: string | number) {
    open = false;
    if (v === value) return;
    value = v;
    onchange?.();
  }
</script>

{#if pill}
  <button bind:this={btn} {id} type="button" class="pill" class:on={value !== options[0]?.v} onclick={() => (open = true)} aria-haspopup="listbox" aria-label={label}>
    <span class="ell">{teks}</span><Icon name="chevron-down" size={14} />
  </button>
{:else}
  <button bind:this={btn} {id} type="button" class="sel" onclick={() => (open = true)} aria-haspopup="listbox" aria-label={label}>
    <span class="ell">{teks}</span><Icon name="chevrons-up-down" size={15} />
  </button>
{/if}

{#if open && btn}
  <Popover anchor={btn} onclose={() => (open = false)} width={280}>
    <div role="listbox">
      {#each options as o (o.v)}
        <button type="button" role="option" aria-selected={o.v === value} class="pop-item" onclick={() => pilih(o.v)}>
          <span class="pop-check">{#if o.v === value}<Icon name="check" size={18} stroke={2.4} />{/if}</span>
          <span class="pop-label">{o.l}</span>
        </button>
      {/each}
    </div>
  </Popover>
{/if}
