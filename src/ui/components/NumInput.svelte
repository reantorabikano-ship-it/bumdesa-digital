<script lang="ts">
  /** Isian angka biasa (jumlah barang, persen, hari, bulan) dengan format Indonesia: 1.250 dan 0,5. */
  let {
    value = $bindable(), id = undefined, desimal = false, placeholder = '0', onchange = undefined,
  }: { value: number | undefined; id?: string; desimal?: boolean; placeholder?: string; onchange?: (e: Event) => void } = $props();

  const fmt = (n: number | undefined) => (n === undefined || n === null || Number.isNaN(n) ? '' : n.toLocaleString('id-ID', { maximumFractionDigits: desimal ? 4 : 0 }));
  let text = $state(fmt(value));
  $effect(() => {
    if (parse(text) !== value) text = fmt(value);
  });
  function parse(t: string): number | undefined {
    const bersih = t.replace(/\./g, '').replace(',', '.');
    if (!bersih.trim()) return undefined;
    const n = Number(bersih);
    return Number.isNaN(n) ? undefined : n;
  }
  function onInput(e: Event) {
    const el = e.target as HTMLInputElement;
    let t = el.value.replace(/[^0-9,]/g, '');
    if (!desimal) t = t.replace(/,/g, '');
    const [bulat, ...pecahan] = t.split(',');
    const angka = bulat.replace(/^0+(?=\d)/, '');
    const dg = angka ? Number(angka).toLocaleString('id-ID') : pecahan.length ? '0' : '';
    text = pecahan.length ? `${dg},${pecahan.join('').slice(0, 4)}` : dg;
    el.value = text;
    value = parse(text);
  }
</script>

<input {id} inputmode={desimal ? 'decimal' : 'numeric'} autocomplete="off" {placeholder} value={text} oninput={onInput} {onchange} />
