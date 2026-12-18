<script lang="ts">
  import { nav } from '../nav.svelte';
  import Riwayat from './Riwayat.svelte';
  import TxDetail from './TxDetail.svelte';
  import AkhirPeriode from './AkhirPeriode.svelte';
  import Piutang from './Piutang.svelte';
  import AsetScreen from './AsetScreen.svelte';
  import Barang from './Barang.svelte';
  import Cadangan from './Cadangan.svelte';
  import Pengaturan from './Pengaturan.svelte';
  import Panduan from './Panduan.svelte';
  import Impor from './Impor.svelte';
  import TopBar from '../components/TopBar.svelte';
  import AturanForm from '../components/AturanForm.svelte';
  import SaldoAwalForm from '../components/SaldoAwalForm.svelte';
  import UnitManager from '../components/UnitManager.svelte';
  import RekeningManager from '../components/RekeningManager.svelte';
  import { app } from '../../lib/data/store.svelte';
  import { tglIndo } from '../../lib/engine/util';

  const cur = $derived(nav.stack.at(-1)!);
</script>

{#key cur}
  {#if cur.screen === 'riwayat'}<Riwayat />
  {:else if cur.screen === 'tx'}<TxDetail id={cur.params?.id as string} />
  {:else if cur.screen === 'akhir-periode'}<AkhirPeriode />
  {:else if cur.screen === 'piutang'}<Piutang />
  {:else if cur.screen === 'aset'}<AsetScreen />
  {:else if cur.screen === 'barang'}<Barang />
  {:else if cur.screen === 'cadangan'}<Cadangan />
  {:else if cur.screen === 'pengaturan'}<Pengaturan />
  {:else if cur.screen === 'panduan'}<Panduan />
  {:else if cur.screen === 'impor'}<Impor />
  {:else if cur.screen === 'aturan'}
    <div class="page"><TopBar title="Aturan AD/ART" />
      {#if app.data.aturan.length}
        <div class="card"><h3>Versi tersimpan</h3><ul class="list">{#each app.data.aturan as a (a.id)}<li><div class="grow"><div class="title">{a.nomorDokumen || 'Tanpa nomor'}</div><div class="muted small">Berlaku mulai {tglIndo(a.berlakuMulai)} · {a.frekuensi} · {a.pos.map((p) => `${p.nama} ${p.persen}%`).join(', ')}</div></div></li>{/each}</ul></div>
      {/if}
      <AturanForm />
    </div>
  {:else if cur.screen === 'saldo-awal'}<div class="page"><TopBar title="Saldo Awal" /><SaldoAwalForm /></div>
  {:else if cur.screen === 'unit'}<div class="page"><TopBar title="Unit Usaha" /><UnitManager /></div>
  {:else if cur.screen === 'rekening'}<div class="page"><TopBar title="Kas & Rekening Bank" /><RekeningManager /></div>
  {:else}<div class="page"><TopBar title="?" /></div>
  {/if}
{/key}
