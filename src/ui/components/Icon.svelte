<script lang="ts">
  import { ICONS, ikonDari } from '../lib/icons';
  let { name, size = 22, stroke = 1.8, class: cls = '' }: { name: string; size?: number; stroke?: number; class?: string } = $props();
  const C = $derived(ICONS[ikonDari(name)]);
</script>

<C {size} strokeWidth={stroke} class={'ico ' + cls} aria-hidden="true" />
