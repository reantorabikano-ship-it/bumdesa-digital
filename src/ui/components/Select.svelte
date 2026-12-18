<script lang="ts">
  import Icon from './Icon.svelte';
  let { value = $bindable(), options, id = undefined, onchange = undefined }: { value: string | number; options: { v: string | number; l: string }[]; id?: string; onchange?: () => void } = $props();
</script>

<div class="sel">
  <select {id} bind:value {onchange}>
    {#each options as o (o.v)}<option value={o.v}>{o.l}</option>{/each}
  </select>
  <Icon name="chevrons-up-down" size={15} />
</div>
