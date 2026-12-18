<script lang="ts">
  import { app, persist } from '../../lib/data/store.svelte';
  import { hashPin } from '../pin';
  import Icon from '../components/Icon.svelte';
  let pin = $state('');
  let salah = $state(false);
  // panjang PIN diketahui sejak versi 1.4; untuk PIN lama dicatat saat pertama berhasil dibuka
  const panjang = $derived(app.data.pinPanjang);
  let cekSedang = false;
  async function cek() {
    if (cekSedang) return;
    cekSedang = true;
    const ok = (await hashPin(pin)) === app.data.pin;
    cekSedang = false;
    if (ok) {
      if (app.data.pinPanjang !== pin.length) { app.data.pinPanjang = pin.length; persist(); }
      app.unlocked = true;
    } else { salah = true; pin = ''; }
  }
  function tekan(n: string) {
    salah = false;
    if (n === 'del') pin = pin.slice(0, -1);
    else if (pin.length < (panjang ?? 8)) {
      pin += n;
      if (panjang && pin.length === panjang) setTimeout(cek, 120); // langsung cek begitu PIN lengkap
    }
  }
</script>

<div class="kunci">
  <img src="./icon.png" alt="" width="64" height="64" />
  <div class="t-title" style="margin-top:14px">Masukkan PIN</div>
  <div class="t-foot muted" style="margin-top:4px">{app.data.profil.nama}</div>
  <div class="dots" class:goyang={salah}>{#each Array(panjang ?? Math.max(4, pin.length)) as _, i (i)}<span class:isi={i < pin.length}></span>{/each}</div>
  <div class="t-foot" style="height:18px;color:var(--red)">{salah ? 'PIN salah, coba lagi' : ''}</div>
  <div class="pad">
    {#each ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as n (n)}<button onclick={() => tekan(n)}>{n}</button>{/each}
    <button class="fn" onclick={() => tekan('del')} aria-label="Hapus"><Icon name="chevron-left" size={26} /></button>
    <button onclick={() => tekan('0')}>0</button>
    <button class="fn ok" onclick={cek} disabled={pin.length < 4} aria-label="Buka"><Icon name="check" size={26} /></button>
  </div>
</div>

<style>
  .kunci { min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 40px 24px; }
  .kunci img { border-radius: 15px; }
  .dots { display: flex; gap: 16px; margin: 28px 0 10px; }
  .dots span { width: 13px; height: 13px; border-radius: 50%; border: 1.5px solid var(--label-2); }
  .dots span.isi { background: var(--label); border-color: var(--label); }
  .goyang { animation: goyang 0.4s; }
  @keyframes goyang { 20%, 60% { transform: translateX(-8px); } 40%, 80% { transform: translateX(8px); } }
  .pad { display: grid; grid-template-columns: repeat(3, 78px); gap: 16px 24px; margin-top: 18px; }
  .pad button { width: 78px; height: 78px; border-radius: 50%; border: 0; background: var(--fill); color: var(--label); font-size: 30px; font-weight: 400; cursor: pointer; display: flex; align-items: center; justify-content: center; }
  .pad button:active { background: var(--label-3); }
  .pad .fn { background: none; color: var(--label-2); }
  .pad .ok { color: var(--accent); }
  .pad .ok:disabled { opacity: 0.3; }
</style>
