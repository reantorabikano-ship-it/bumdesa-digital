<script lang="ts">
  import TopBar from '../components/TopBar.svelte';

  const bab: { judul: string; isi: string[] }[] = [
    {
      judul: '1. Mencatat transaksi harian',
      isi: [
        'Buka menu Catat, lalu pilih Uang Masuk, Uang Keluar, atau Lainnya.',
        'Pilih kategori (misalnya "Pendapatan usaha" atau "Gaji & honor"), unit usaha, kas yang dipakai, lalu isi nominal dan keterangan.',
        'Nomor bukti (BKM untuk kas masuk, BKK untuk kas keluar) dibuat otomatis. Kuitansi bisa dicetak dari detail transaksi.',
        'Penjualan atau pembelian yang belum dibayar dicatat lewat Lainnya → Penjualan tempo / Pembelian tempo. Saat dibayar, pakai kategori "Pelunasan piutang" atau "Bayar utang".',
        'Uang pindah dari kas tunai ke bank (atau sebaliknya) dicatat lewat Lainnya → Pindah kas, bukan sebagai uang masuk/keluar.',
      ],
    },
    {
      judul: '2. Salah catat?',
      isi: [
        'Buka Riwayat, pilih transaksinya, lalu tekan Ubah. Laporan langsung ikut berubah.',
        'Transaksi yang dibatalkan tetap tersimpan dengan tanda batal agar jejak audit terjaga.',
        'Transaksi di bulan yang sudah ditutup tidak bisa diubah. Buka kunci bulan itu dulu di menu Akhir bulan (butuh PIN bila diaktifkan).',
      ],
    },
    {
      judul: '3. Akhir bulan',
      isi: [
        'Di Lainnya → Akhir bulan & tutup buku, isi nilai stok opname untuk unit yang memakai cara opname.',
        'Tekan Tutup bulan. Aplikasi otomatis mencatat penyusutan aset, harga pokok penjualan dari stok opname, dan penyisihan piutang tak tertagih sesuai Kepmendesa 136/2022.',
        'Jika AD/ART mengatur pembagian bulanan, bagi hasil juga dihitung saat itu.',
      ],
    },
    {
      judul: '4. Tutup buku tahunan',
      isi: [
        'Setelah Desember ditutup, tekan Tutup buku. Aplikasi menghitung bagi hasil untuk desa dan pos lain sesuai Aturan AD/ART, lalu menutup akun pendapatan dan beban.',
        'Coba dulu Simulasi pembagian untuk diperiksa direktur dan pengawas.',
      ],
    },
    {
      judul: '5. Laporan',
      isi: [
        'Menu Laporan berisi 5 laporan resmi: Laba Rugi, Perubahan Ekuitas, Posisi Keuangan (Neraca), Arus Kas, dan Catatan atas Laporan Keuangan (CaLK).',
        'Pilih periode (bulan, triwulan, semester, tahun) dan cakupan: gabungan seluruh BUM Desa, Kantor Pusat saja, atau per unit usaha.',
        'Semua laporan bisa dibagikan sebagai PDF (satu laporan atau satu paket lengkap), Excel, atau CSV.',
        'Jurnal, buku besar, dan neraca saldo tersedia di bagian Detail Akuntan untuk pemeriksa.',
      ],
    },
    {
      judul: '6. Menjaga data tetap aman',
      isi: [
        'Data tersimpan hanya di HP ini dan aplikasi tidak butuh internet.',
        'Buat cadangan minimal seminggu sekali di Lainnya → Cadangan, lalu simpan file .bumdesa di tempat lain (WhatsApp, email, flashdisk).',
        'Aplikasi juga menyimpan 4 cadangan otomatis terakhir di dalam HP.',
        'Pindah HP: buat cadangan di HP lama, kirim filenya, pasang aplikasi di HP baru, lalu pilih Pulihkan.',
        'Jangan hapus aplikasi sebelum membuat cadangan, karena data ikut terhapus.',
      ],
    },
    {
      judul: '7. Istilah singkat',
      isi: [
        'Piutang: uang yang belum dibayar pelanggan kepada BUM Desa.',
        'Utang: uang yang belum dibayar BUM Desa kepada pihak lain.',
        'Penyusutan: pengurangan nilai aset (kendaraan, mesin, gedung) setiap bulan karena dipakai.',
        'Stok opname: menghitung sisa barang di gudang/toko pada akhir bulan.',
        'Bagi hasil / PADes: bagian laba untuk desa sesuai AD/ART.',
        'RK (Rekening Koran) Pusat/Unit: akun penghubung antara kantor pusat dan unit usaha; dibuat otomatis dan tidak muncul di laporan gabungan.',
      ],
    },
  ];
  let buka = $state<number | null>(0);
</script>

<div class="page">
  <TopBar title="Panduan" />
  {#each bab as b, i (b.judul)}
    <div class="card">
      <button class="ghost block" style="justify-content:space-between;text-align:left;font-weight:700" onclick={() => (buka = buka === i ? null : i)} aria-expanded={buka === i}>
        <span>{b.judul}</span><span>{buka === i ? '−' : '+'}</span>
      </button>
      {#if buka === i}<ul style="margin:8px 0 0;padding-left:20px;line-height:1.55">{#each b.isi as t, j (j)}<li>{t}</li>{/each}</ul>{/if}
    </div>
  {/each}
</div>
