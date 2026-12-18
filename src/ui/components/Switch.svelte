<script lang="ts">
  let { checked = $bindable(false), label = '', onchange = undefined }: { checked?: boolean; label?: string; onchange?: () => void } = $props();
</script>

<span class="switch sw"><input type="checkbox" role="switch" aria-label={label} bind:checked {onchange} /><span></span></span>
