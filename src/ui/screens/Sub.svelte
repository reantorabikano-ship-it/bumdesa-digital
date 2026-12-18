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
  import LaporanView from './LaporanView.svelte';
  import AturanScreen from './AturanScreen.svelte';
  import TopBar from '../components/TopBar.svelte';
  import SaldoAwalForm from '../components/SaldoAwalForm.svelte';
  import UnitManager from '../components/UnitManager.svelte';
  import RekeningManager from '../components/RekeningManager.svelte';
  import { back } from '../nav.svelte';

  const cur = $derived(nav.stack.at(-1)!);
</script>

{#key cur}
  <div class="enter">
    {#if cur.screen === 'riwayat'}<Riwayat />
    {:else if cur.screen === 'tx'}<TxDetail id={cur.params?.id as string} />
    {:else if cur.screen === 'lap'}<LaporanView id={cur.params?.id as string} />
    {:else if cur.screen === 'akhir-periode'}<AkhirPeriode />
    {:else if cur.screen === 'piutang'}<Piutang />
    {:else if cur.screen === 'aset'}<AsetScreen />
    {:else if cur.screen === 'barang'}<Barang />
    {:else if cur.screen === 'cadangan'}<Cadangan />
    {:else if cur.screen === 'pengaturan'}<Pengaturan />
    {:else if cur.screen === 'panduan'}<Panduan />
    {:else if cur.screen === 'impor'}<Impor />
    {:else if cur.screen === 'aturan'}<AturanScreen />
    {:else if cur.screen === 'saldo-awal'}<div class="page"><TopBar title="Saldo awal" large /><SaldoAwalForm onsaved={back} /></div>
    {:else if cur.screen === 'unit'}<div class="page"><TopBar title="Unit usaha" large /><UnitManager /></div>
    {:else if cur.screen === 'rekening'}<div class="page"><TopBar title="Kas & rekening" large /><RekeningManager /></div>
    {:else}<div class="page"><TopBar title="" /></div>
    {/if}
  </div>
{/key}
