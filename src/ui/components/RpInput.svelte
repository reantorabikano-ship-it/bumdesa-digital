<script lang="ts">
  let { value = $bindable(0), big = false, placeholder = '0', id = undefined }: { value?: number; big?: boolean; placeholder?: string; id?: string } = $props();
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

<input {id} class:big inputmode="numeric" autocomplete="off" {placeholder} value={text} oninput={onInput} />
