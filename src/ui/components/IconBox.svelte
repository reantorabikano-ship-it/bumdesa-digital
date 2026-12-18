<script lang="ts">
  import Icon from './Icon.svelte';
  /** Kotak ikon berwarna gaya iOS. */
  let { name, tone = 'accent', size = 30 }: { name: string; tone?: 'accent' | 'green' | 'red' | 'orange' | 'blue' | 'indigo' | 'gray' | 'teal' | 'yellow'; size?: number } = $props();
</script>

<span class="ibox t-{tone}" style="width:{size}px;height:{size}px;border-radius:{Math.round(size * 0.24)}px"><Icon {name} size={Math.round(size * 0.6)} stroke={2} /></span>
