# CLAUDE.md — Konteks proyek BUM Desa Digital

Dokumen ini untuk Claude (atau developer) yang melanjutkan proyek. Baca seluruhnya sebelum mengubah kode.

## Ringkasan

**BUM Desa Digital** adalah aplikasi Android **offline** untuk pembukuan BUM Desa (Badan Usaha Milik Desa).
Bendahara mencatat transaksi harian dengan bahasa sehari-hari ("Uang masuk", "Uang keluar"), lalu aplikasi
menyusun jurnal dan laporan keuangan resmi sesuai **Kepmendesa PDTT No. 136 Tahun 2022, Lampiran I**
(hanya BUM Desa; BUM Desa Bersama / Lampiran II sengaja **tidak** didukung).

- Pemilik: Rean (GitHub `reantorabikano-ship-it`). Berbahasa Indonesia, zona waktu Asia/Jakarta (WIB).
- Repo: https://github.com/reantorabikano-ship-it/bumdesa-digital (privat), branch `main`.
- Versi terakhir: **1.5.0** (19 Des 2026).
- Target: Android 7.0+ (minSdk 24), HP dan tablet. Juga **Windows** (dua installer: Windows 10/11 dengan Electron 45,
  Windows 8/8.1 dengan Electron 22). Tanpa internet, tanpa akun, tanpa server.
- Pengguna sasaran: bendahara/pengurus BUM Desa yang bukan akuntan, sering "malas input" dan sudah punya catatan lama di Excel.

## Teknologi

- Svelte 5 (runes) + Vite 7 + TypeScript, dibungkus **Capacitor 8.4.3**.
- Penyimpanan: `@capacitor-community/sqlite` di Android; localStorage di browser (mode dev).
- Plugin: filesystem, share, status-bar, app (tombol kembali).
- Ekspor: pdfmake (PDF A4/F4), write-excel-file + fflate (Excel, termasuk dropdown), read-excel-file (impor).
- UI: font Inter (@fontsource-variable/inter), ikon @lucide/svelte (didaftarkan manual di `src/ui/lib/icons.ts`).
- Tes: Vitest (`tests/`), cek tipe `npm run check` (svelte-check, target 0 error).

## Struktur kode

```
src/lib/engine/   mesin akuntansi murni (tanpa UI)
  coa.ts          bagan akun Kepmendesa (+ akun RK antar unit)
  catalog.ts      KATALOG_USAHA: jenis unit usaha (toko, pertashop, wisata, air bersih, ...) → akun pendapatan
  setup.ts        dataKosong, tambahUnit, tambahRekening, simpanAturan
  transaksi.ts    buatTx dll.;  posting.ts: repostAll (jurnal dibangun ulang dari transaksi)
  reports.ts      Laba Rugi, Perubahan Ekuitas, Posisi Keuangan (neraca), Arus Kas langsung
  closing.ts      tutup bulan/buku: penyusutan, HPP stok opname, penyisihan piutang, bagi hasil AD/ART
  saldoAwal.ts    saldo awal (laba ditahan dihitung otomatis sebagai penyeimbang)
  imporTemplate.ts impor Excel multi-sheet (lihat bawah); impor.ts = format lama
  calk.ts         Catatan atas Laporan Keuangan
src/lib/data/     store.svelte.ts (app.data, mutate, persist, toast, autoBackup), files, cadangan
src/lib/export/   pdf, excel, templateImpor.ts (pembuat template .xlsx + dropdown)
src/lib/data/desktop.ts  jembatan Windows: desktop() = window.bdDesktop atau null; PERANGKAT = 'HP' | 'komputer'
electron/         main.cjs + preload.cjs (Electron). Harus tetap jalan di Electron 22 / Node 16 (Windows 8)
scripts/siapkan-desktop.mjs  menyiapkan .desktop/<win10|win8>/ untuk electron-builder (tanpa dependensi Android)
src/ui/           App.svelte, nav.svelte.ts, screens/, components/, lib/ (backbutton, tour, portal, icons, dialog)
tests/            akuntansi, impor, imporTemplate, master
android/          proyek Android Capacitor
.github/workflows/build-apk.yml  build + rilis otomatis
```

## Prinsip desain yang sudah disepakati dengan pemilik

- **Gaya iOS** yang bersih, tema **terang & gelap** (`[data-theme]` di `src/app.css`). Jangan pakai kontrol HTML/Android bawaan
  yang terlihat "mentah": dropdown memakai `Select.svelte`/`Popover.svelte`, tanggal memakai `DateInput.svelte`
  (bisa ketuk judul untuk pilih tahun → bulan), angka uang memakai `RpInput`/`NumInput` (format titik ribuan 2.000.000).
- Kelas desain utama: `.section`, `.group`, `.row`, `.row.field`, `.sheet`, `.alert`, `.pill`, `.btn`.
- **Safe area**: `--sa-top`/`--sa-bottom`; `StatusBar.overlaysWebView=false` (kalau tidak, bilah jam menutupi konten di Android ≤14).
- Teks tidak bisa terseleksi (`user-select: none`) agar bilah "Salin/Bagikan" tidak muncul tak sengaja.
- **Tombol kembali HP**: `saatKembali(fn)` di `src/ui/lib/backbutton.ts` (tumpukan handler). Urutan: tutup popover/dialog → mundur layar → ke Beranda → keluar (minimize).
- Hapus, bukan sekadar nonaktifkan, untuk unit/rekening/kategori/barang/aturan, dengan pengaman bila sudah dipakai transaksi.
- Awal aplikasi harus terasa **ringan**: 3 slide pengenalan → hanya isi **nama BUM Desa** (wajib) → pilih
  "Isi langkah demi langkah" atau "Isi lewat Excel". Semua langkah lain boleh dilewati.
- Tur panduan sekali setelah pengaturan awal (`data-tour` di elemen; kunci localStorage `bd:tur-selesai`).
- PIN 4–8 digit; jumlah titik di layar kunci mengikuti panjang PIN (`pinPanjang`).
- Bahasa UI: Indonesia sehari-hari, hindari istilah akuntansi di layar pencatatan.

## Versi Windows (Electron)

- Halaman web sama persis dengan APK. Kode yang menyentuh sistem memeriksa `desktop()` lebih dulu, lalu `Capacitor.isNativePlatform()`,
  lalu jatuh ke perilaku peramban. Jangan memakai plugin Capacitor tanpa cabang desktop.
- Data: `%APPDATA%\BUM Desa Digital\data\appdata.json` (tulis aman: .tmp → rename, salinan .bak). Cadangan otomatis di `...\cadangan` (4 terakhir).
- `simpanDanBagikan` di Windows membuka "Simpan sebagai" lalu Explorer; mengembalikan '' bila dibatalkan.
- Teks layar yang menyebut perangkat memakai `PERANGKAT` ("HP"/"komputer"), bukan "HP" langsung.
- Electron 22 = versi terakhir untuk Windows 7/8/8.1; jangan naikkan varian `win8`. Fitur web baru harus tetap jalan di Chromium 108.
- Installer win10 hanya x64 (Electron baru tanpa ia32); installer win8 x64 + ia32 dan juga dipakai Windows 10 32-bit.
- Satu jendela saja (single instance lock) agar data tidak saling menimpa. Tanpa bilah menu; Esc = kembali, Ctrl +/−/0 = zoom, F11 = layar penuh.

## Impor Excel (fitur andalan)

Template diunduh dari **Lainnya › Impor dari Excel** dan sudah terisi data BUM Desa itu. Sheet:
PETUNJUK, PROFIL, UNIT USAHA, KAS & REKENING, ATURAN AD-ART, BUKU KAS, SALDO AWAL, PIUTANG & UTANG, ASET TETAP, BARANG & STOK, DAFTAR.

- Dropdown (data validation) disisipkan ke XML via fflate. Kolom Unit/Kas di sheet lain merujuk langsung ke sheet
  UNIT USAHA / KAS & REKENING di file yang sama (nama sheet dikutip, `&` di-escape `&amp;`).
- `bacaTemplate` bekerja pada **salinan** data: profil → unit → kas → aturan diterapkan dulu ke salinan, lalu sheet lain dibaca
  memakai unit/kas baru itu. `terapkanTemplate` menyimpan semuanya. Pencocokan unit/kas berdasarkan nama → impor ulang tidak menggandakan.
- BUKU KAS meniru buku kas umum (Tanggal, Uraian, Penerimaan, Pengeluaran, Kategori, Unit, Kas, Pihak). Baris "Saldo/Jumlah/Total" dilewati.
  Kategori kosong ditebak dari uraian (`buatPenebak`, belajar dari transaksi yang ada).
- SALDO AWAL: kolom Pos | Kas / Unit | Nilai. Label format lama ("Uang di Kas Tunai", "Persediaan … · Unit") tetap dikenali.
- Sebelum simpan, layar menampilkan ringkasan + daftar baris bermasalah (sheet & nomor baris) + kategori yang ditebak.

## Rilis

- Naikkan `"version"` di `package.json`, commit, push ke `main`. Workflow otomatis membuat **GitHub Release** bertag versi itu
  (tanpa "v") dengan `BUM-Desa-Digital-<versi>.apk` terlampir, bila Release untuk versi tersebut belum ada. Job `windows`
  (runner Windows, setelah APK berhasil) lalu menempelkan `…-Windows-10-11.exe` dan `…-Windows-8.exe`.
- electron-builder dipanggil lewat `npx electron-builder@26` dan **tidak** ada di package.json, supaya package-lock Android tidak berubah.
  Push tanpa menaikkan versi hanya menghasilkan artifact build.
- APK ditandatangani kunci rilis dari secret repo (`KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD`).
  Keystore disimpan terpisah oleh pemilik dan **tidak boleh** masuk repo. Kunci harus selalu sama agar pembaruan bisa dipasang di atas versi lama tanpa hapus data.

## Pengembangan

```bash
npm ci
npm run dev      # browser, data di localStorage
npm test         # 17 tes
npm run check    # 0 error
npm run build
```

Sebelum rilis: `npm test`, `npm run check`, build, dan uji alur di browser (terang & gelap, lebar HP 390px dan tablet).
Untuk Windows, coba juga installer dari artifact Actions di Windows 10/11 dan, bila ada, Windows 8.1.

## Riwayat versi

- **1.5.0** Versi Windows: installer Windows 10/11 64-bit (Electron 45) dan Windows 8/8.1 + Windows 10 32-bit (Electron 22);
  data di %APPDATA%, simpan lewat "Simpan sebagai", teks layar menyebut HP/komputer.
- **1.4.0** Template Excel lengkap (Profil, Unit, Kas, Aturan) dengan dropdown lintas sheet; impor tanpa data ganda; SALDO AWAL 3 kolom;
  pilihan "Isi lewat Excel" di awal; kalender pilih tahun; titik PIN sesuai panjang; angka bertitik; lembar gelap tidak tembus pandang di tablet.
- **1.3.1** Tolak nama kas berisi angka saja; tebakan "pelunasan kasbon".
- **1.3.0** Pembuka ringan (slide + nama saja); template impor multi-sheet; tebak kategori; tur panduan.
- **1.2.2** Tombol kembali HP mengikuti navigasi aplikasi.
- **1.2.1** Bilah status tidak menutupi konten di Android ≤14.
- **1.2.0** Dropdown & kalender buatan sendiri; cegah bilah Salin/Bagikan.
- **1.1.0** Desain ulang ala iOS, tema terang/gelap, fitur hapus; rilis otomatis.
- **1.0.0** Rilis pertama: pencatatan offline + 5 laporan Kepmendesa + Detail Akuntan.

## Ide lanjutan yang pernah dibahas (belum dikerjakan)

- Tempel teks dari catatan HP/WhatsApp ("12/12 jual gula 1.750.000") menjadi transaksi.
- Transaksi rutin (honor, listrik) tinggal konfirmasi; tombol "Salin transaksi"; mode isi banyak baris seperti tabel.
- Baca foto buku tulis (OCR) — ditunda karena sulit akurat secara offline.
