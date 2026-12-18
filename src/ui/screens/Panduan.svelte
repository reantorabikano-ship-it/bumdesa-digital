<script lang="ts">
  import TopBar from '../components/TopBar.svelte';
  import Icon from '../components/Icon.svelte';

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
        'Data hanya tersimpan di HP ini dan aplikasi tidak memerlukan internet.',
        'Buat cadangan minimal seminggu sekali di Lainnya › Cadangan & pulihkan, lalu simpan file .bumdesa di tempat lain seperti WhatsApp, email, atau flashdisk.',
        'Aplikasi juga menyimpan 4 cadangan otomatis terakhir di dalam HP.',
        'Pindah HP: buat cadangan di HP lama, kirim filenya, pasang aplikasi di HP baru, lalu pilih Pulihkan.',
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
