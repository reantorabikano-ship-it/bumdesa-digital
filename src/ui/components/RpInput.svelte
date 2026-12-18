<script lang="ts">
  let { value = $bindable(), big = false, placeholder = '0', id = undefined }: { value?: number | undefined; big?: boolean; placeholder?: string; id?: string } = $props();
  let text = $state(value ? Math.round(value).toLocaleString('id-ID') : '');
  $effect(() => {
    const cur = Number(text.replace(/[^0-9]/g, '')) || 0;
    if (cur !== value) text = value ? Math.round(value).toLocaleString('id-ID') : '';
  });
  function onInput(e: Event) {
    const el = e.target as HTMLInputElement;
    const digits = el.value.replace(/[^0-9]/g, '');
    value = Number(digits) || 0;
    text = digits ? Number(digits).toLocaleString('id-ID') : '';
    el.value = text;
  }
</script>

{#if big}
  <div class="amount"><span class="cur">Rp</span><input {id} inputmode="numeric" autocomplete="off" {placeholder} value={text} oninput={onInput} aria-label="Jumlah uang" style:width="{(text || placeholder).length * 0.62 + 0.3}em" /></div>
{:else}
  <input {id} inputmode="numeric" autocomplete="off" {placeholder} value={text} oninput={onInput} />
{/if}
