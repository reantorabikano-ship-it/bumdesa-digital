<script lang="ts">
  import TopBar from '../components/TopBar.svelte';
  import Icon from '../components/Icon.svelte';
  import IconBox from '../components/IconBox.svelte';
  import { go } from '../nav.svelte';
  import { mulaiTur } from '../lib/tour.svelte';
  import { PERANGKAT } from '../../lib/data/desktop';

  const bab: { judul: string; isi: string[] }[] = [
    {
      judul: 'Mencatat transaksi harian',
      isi: [
        'Buka menu Catat, pilih Uang masuk atau Uang keluar di bagian atas, lalu ketuk kategorinya. Kategori yang paling sering dipakai otomatis berada di atas.',
        'Isi jumlah uang, lalu periksa tanggal, unit usaha, dan kas yang dipakai. Keterangan dan foto nota boleh dikosongkan.',
        'Nomor bukti dibuat otomatis: BKM untuk kas masuk dan BKK untuk kas keluar. Kuitansi PDF bisa dibuat dari detail transaksi.',
        'Penjualan atau pembelian yang dibayar belakangan dicatat di Catat › Lainnya › Penjualan tempo atau Pembelian tempo. Saat dibayar, pakai kategori "Terima pelunasan piutang" atau "Bayar utang ke pemasok".',
        'Uang yang dipindah dari kas tunai ke bank, atau sebaliknya, dicatat di Catat › Lainnya › Pindah kas. Jangan dicatat sebagai uang masuk atau keluar.',
      ],
    },
    {
      judul: 'Memindahkan catatan lama dari Excel',
      isi: [
        'Buka Lainnya › Impor dari Excel, lalu unduh template. Template berisi sheet Buku Kas, Saldo Awal, Piutang & Utang, Aset Tetap, serta Barang & Stok.',
        'Salin-tempel dari buku kas lama ke sheet Buku Kas: Tanggal, Uraian, Penerimaan, Pengeluaran. Kategori boleh dikosongkan karena aplikasi menebaknya dari uraian.',
        'Transaksi sebelum tanggal mulai pembukuan tidak perlu dimasukkan satu per satu. Cukup isi posisinya di sheet Saldo Awal.',
        'Saat impor, aplikasi menampilkan ringkasan dan baris yang perlu diperbaiki. Data baru disimpan setelah Anda menekan Simpan.',
      ],
    },
    {
      judul: 'Kalau salah catat',
      isi: [
        'Buka Riwayat, ketuk transaksinya, lalu pilih Ubah transaksi. Laporan langsung ikut berubah.',
        'Batalkan transaksi bila tidak jadi. Transaksi yang dibatalkan tetap tersimpan dengan tanda batal agar jejak pemeriksaan terjaga.',
        'Bulan yang sudah ditutup terkunci. Buka kuncinya di Lainnya › Tutup bulan & tutup buku (memerlukan PIN bila dipasang).',
      ],
    },
    {
      judul: 'Tutup bulan',
      isi: [
        'Buka Lainnya › Tutup bulan & tutup buku. Unit yang memakai stok opname diminta mengisi nilai sisa stok.',
        'Ketuk Tutup bulan. Aplikasi mencatat otomatis penyusutan aset, harga pokok penjualan, dan penyisihan piutang sesuai Kepmendesa 136/2022.',
        'Bila AD/ART mengatur pembagian bulanan atau per semester, bagi hasil ikut dihitung saat itu.',
      ],
    },
    {
      judul: 'Tutup buku tahunan',
      isi: [
        'Setelah Desember ditutup, tombol Tutup buku muncul. Laba atau rugi dipindahkan ke saldo laba dan menjadi saldo awal tahun berikutnya.',
        'Periksa simulasi pembagian hasil usaha bersama direktur dan pengawas sebelum menutup Desember.',
      ],
    },
    {
      judul: 'Laporan',
      isi: [
        'Menu Laporan berisi lima laporan resmi: Laba Rugi, Perubahan Ekuitas, Posisi Keuangan, Arus Kas, dan Catatan atas Laporan Keuangan.',
        'Pilih periode (bulan, semester, tahun, atau rentang tanggal) dan cakupannya: gabungan, Kantor Pusat, atau satu unit usaha.',
        'Simpan atau bagikan sebagai PDF ukuran A4 atau F4, Excel, maupun CSV.',
        'Buku kas harian, jurnal, buku besar, dan neraca saldo ada di bagian Detail untuk akuntan & pemeriksa.',
      ],
    },
    {
      judul: 'Menjaga data tetap aman',
      isi: [
        'Data hanya tersimpan di ' + PERANGKAT + ' ini dan aplikasi tidak memerlukan internet.',
        'Buat cadangan minimal seminggu sekali di Lainnya › Cadangan & pulihkan, lalu simpan file .bumdesa di tempat lain seperti WhatsApp, email, atau flashdisk.',
        'Aplikasi juga menyimpan 4 cadangan otomatis terakhir di dalam ' + PERANGKAT + '.',
        'Pindah ' + PERANGKAT + ': buat cadangan di ' + PERANGKAT + ' lama, kirim atau salin filenya, pasang aplikasi di ' + PERANGKAT + ' baru, lalu pilih Pulihkan. Cara ini juga untuk memindahkan data antara HP dan komputer.',
        'Jangan menghapus aplikasi sebelum membuat cadangan, karena data ikut terhapus.',
      ],
    },
    {
      judul: 'Istilah singkat',
      isi: [
        'Piutang: uang yang belum dibayar pelanggan kepada BUM Desa.',
        'Utang: uang yang belum dibayar BUM Desa kepada pihak lain.',
        'Penyusutan: berkurangnya nilai aset seperti kendaraan, mesin, atau gedung setiap bulan karena dipakai.',
        'Stok opname: menghitung sisa barang di gudang atau toko pada akhir bulan.',
        'Bagi hasil atau PADes: bagian laba untuk desa sesuai AD/ART.',
        'RK Pusat dan RK Unit: akun penghubung antara Kantor Pusat dan unit usaha. Dibuat otomatis dan tidak muncul di laporan gabungan.',
      ],
    },
  ];
  let buka = $state<number | null>(0);
</script>

<div class="page">
  <TopBar title="Panduan" large />
  <div class="section">
    <div class="group ic">
      <button class="row tap" onclick={() => { go('beranda'); setTimeout(mulaiTur, 400); }}>
        <IconBox name="sparkles" tone="indigo" />
        <div class="main"><div class="title">Tur singkat aplikasi</div><div class="sub">Kenali bagian-bagian penting dalam 1 menit</div></div>
        <Icon name="chevron-right" size={18} class="chev" />
      </button>
    </div>
  </div>
  <div class="group">
    {#each bab as b, i (b.judul)}
      <div class="row-wrap">
        <button class="row tap" onclick={() => (buka = buka === i ? null : i)} aria-expanded={buka === i}>
          <span class="main t-head" style="font-size:16px">{b.judul}</span>
          <span class="putar" class:on={buka === i}><Icon name="chevron-down" size={18} /></span>
        </button>
        {#if buka === i}
          <ol class="isi">{#each b.isi as t, j (j)}<li>{t}</li>{/each}</ol>
        {/if}
      </div>
    {/each}
  </div>
</div>

<style>
  .putar { color: var(--label-3); transition: transform 0.25s var(--ease); }
  .putar.on { transform: rotate(180deg); }
  .isi { margin: 0; padding: 0 20px 16px 36px; color: var(--label); font-size: 15px; line-height: 1.55; }
  .isi li + li { margin-top: 8px; }
  .isi li::marker { color: var(--label-2); }
</style>
