# BUM Desa Digital

Aplikasi Android untuk pembukuan BUM Desa yang **sepenuhnya offline**. Bendahara cukup mencatat transaksi harian, lalu aplikasi menyusun laporan keuangan lengkap sesuai **Kepmendesa PDTT No. 136 Tahun 2022 (Lampiran I)**.

- Berjalan di **Android 7.0 ke atas**, untuk HP maupun tablet. Di layar lebar, menu pindah ke samping.
- Data tersimpan di HP dalam database SQLite. Tidak butuh internet dan tidak ada server.
- Laporan yang dihasilkan: Laba Rugi, Perubahan Ekuitas, Posisi Keuangan, Arus Kas (metode langsung), dan CaLK. Laporan bisa dibuat per unit usaha, untuk Kantor Pusat, atau gabungan. Semuanya bisa disimpan sebagai PDF (A4/F4), Excel, atau CSV.

## Fitur utama

| Menu | Isi |
|---|---|
| **Wizard awal** | Profil BUM Desa, tanggal mulai pembukuan, unit usaha (opsional, berbagai jenis), kas & rekening bank (opsional), saldo awal (opsional), Aturan AD/ART |
| **Beranda** | Total uang, ringkasan laba bulan ini, grafik 6 bulan, pengingat (tutup bulan, cadangan, piutang jatuh tempo) |
| **Catat** | Uang Masuk / Uang Keluar per kategori, Pindah kas, Penjualan & pembelian tempo, Jual aset. Nomor BKM/BKK otomatis, foto nota, kuitansi PDF |
| **Laporan** | 5 laporan resmi beserta pembanding, ditambah Detail Akuntan (jurnal umum, buku besar, neraca saldo) |
| **Lainnya** | Riwayat & edit transaksi, akhir bulan & tutup buku, piutang/utang, aset tetap, daftar barang, cadangan & pulihkan, impor Excel, pengaturan, panduan |

Proses yang berjalan otomatis saat **Tutup bulan / Tutup buku**:
- Penyusutan aset tetap dengan metode garis lurus, mulai bulan berikutnya, memakai masa manfaat standar Kepmendesa.
- HPP dari stok opname. Untuk unit yang memakai stok per barang, HPP dihitung dengan harga rata-rata.
- Penyisihan piutang tak tertagih berdasarkan umur piutang (0,5% / 10% / 50% / 100%, bisa diubah).
- Bagi hasil sesuai **Aturan AD/ART** milik masing-masing BUM Desa. Pos dan persentasenya bebas diatur, aturan punya versi dengan tanggal berlaku, ada opsi menutup rugi lebih dulu, dan ada simulasi sebelum tutup buku.
- Jurnal penutup akhir tahun.

## Mendapatkan APK

APK dibuat otomatis oleh GitHub Actions (`.github/workflows/build-apk.yml`):

1. **Setiap push ke `main`**: buka tab **Actions** → pilih run terbaru → di bagian **Artifacts**, unduh `BUM-Desa-Digital-…`. Hasilnya file zip yang berisi APK.
2. **Rilis resmi**: buat tag versi, misalnya `v1.0.0` (bisa lewat **Releases → Draft a new release → Choose a tag → v1.0.0**). Workflow akan menerbitkan Release yang berisi file `BUM-Desa-Digital-1.0.0.apk`.
3. **Manual**: **Actions → Build APK → Run workflow**.

### Kunci tanda tangan (wajib sebelum APK dibagikan)

Agar aplikasi bisa diperbarui tanpa harus dihapus dulu (menghapus aplikasi berarti data di HP ikut hilang), semua APK harus ditandatangani dengan kunci yang **sama**. Isi 4 secret di **Settings → Secrets and variables → Actions**:

| Secret | Isi |
|---|---|
| `KEYSTORE_BASE64` | isi keystore `.jks` dalam bentuk base64 (`base64 -w0 kunci.jks`) |
| `KEYSTORE_PASSWORD` | kata sandi keystore |
| `KEY_ALIAS` | alias kunci |
| `KEY_PASSWORD` | kata sandi kunci |

Kalau secret belum diisi, workflow tetap menghasilkan APK, tapi APK itu ditandatangani kunci debug sementara. APK seperti itu hanya untuk uji coba.

Untuk membuat keystore baru:

```bash
keytool -genkeypair -keystore kunci.jks -storetype PKCS12 -alias bumdesa \
  -keyalg RSA -keysize 4096 -validity 10950 -dname "CN=BUM Desa Digital, C=ID"
```

## Pengembangan

Kebutuhan: Node.js 22. Untuk build lokal juga dibutuhkan JDK 21 dan Android SDK.

```bash
npm ci
npm run dev        # jalankan di browser (data tersimpan di localStorage)
npm test           # uji mesin akuntansi
npm run check      # cek tipe Svelte/TypeScript
npm run build      # build web ke dist/
npx cap sync android && cd android && ./gradlew assembleRelease
```

Struktur kode:

```
src/lib/engine/   mesin akuntansi murni (tanpa UI): bagan akun Kepmendesa, posting jurnal,
                  laporan, tutup bulan/buku, penyusutan, piutang, saldo awal, CaLK, impor
src/lib/data/     penyimpanan (SQLite di Android, localStorage di browser), file & cadangan
src/lib/export/   PDF (pdfmake) dan Excel/CSV, semuanya dibuat di HP
src/ui/           layar dan komponen (Svelte 5)
tests/            uji siklus akuntansi lengkap
android/          proyek Android (Capacitor 8, minSdk 24 = Android 7.0)
```

Teknologi yang dipakai: Svelte 5, Vite, TypeScript, Capacitor 8, @capacitor-community/sqlite, pdfmake, read-excel-file, dan write-excel-file. Semua pustaka ikut dibundel ke dalam APK, sehingga tidak ada yang dimuat dari internet.
