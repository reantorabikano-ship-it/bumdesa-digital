<script lang="ts">
  import { app } from '../../lib/data/store.svelte';
  import { hashPin } from '../pin';
  let pin = $state('');
  let salah = $state(false);
  async function cek() {
    if ((await hashPin(pin)) === app.data.pin) app.unlocked = true;
    else { salah = true; pin = ''; }
  }
</script>

<div class="page" style="max-width:420px;padding-top:15vh">
  <div class="card" style="text-align:center">
    <div style="font-size:3rem">🔒</div>
    <h1>BUM Desa Digital</h1>
    <p class="muted">{app.data.profil.nama}</p>
    <label class="field"><span>Masukkan PIN</span>
      <input type="password" inputmode="numeric" maxlength="8" bind:value={pin} onkeydown={(e) => e.key === 'Enter' && cek()} />
    </label>
    {#if salah}<div class="notice err">PIN salah.</div>{/if}
    <button class="block" onclick={cek}>Buka</button>
  </div>
</div>
