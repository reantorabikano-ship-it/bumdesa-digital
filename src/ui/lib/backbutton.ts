import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { back, go, nav } from '../nav.svelte';
import { app } from '../../lib/data/store.svelte';

/**
 * Tombol kembali Android. Elemen yang sedang terbuka (dialog, sheet, menu
 * pilihan, langkah wizard) mendaftarkan penutupnya di sini; yang terakhir
 * dibuka ditutup lebih dulu, persis seperti tombol "Kembali" di layar.
 */
const tumpukan: (() => void)[] = [];

/** Daftarkan penutup; kembalikan fungsi untuk melepasnya. Cocok dipakai di $effect/onMount. */
export function saatKembali(tutup: () => void): () => void {
  tumpukan.push(tutup);
  return () => {
    const i = tumpukan.lastIndexOf(tutup);
    if (i >= 0) tumpukan.splice(i, 1);
  };
}

export function tanganiKembali(): boolean {
  if (!app.loaded || !app.unlocked) return false; // layar PIN: keluar ke latar belakang
  const atas = tumpukan.at(-1);
  if (atas) { atas(); return true; }
  if (!app.data.siap) return false; // langkah awal pertama tidak punya menu di belakangnya
  if (nav.stack.length) { back(); return true; }
  if (nav.tab !== 'beranda') { go('beranda'); return true; }
  return false;
}

export function initTombolKembali() {
  if (!Capacitor.isNativePlatform()) {
    // di peramban, tombol Esc berperan sebagai tombol kembali
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape') tanganiKembali(); });
    return;
  }
  App.addListener('backButton', () => {
    if (!tanganiKembali()) App.minimizeApp();
  });
}
