/**
 * Jembatan ke versi Windows (Electron). Di Android dan peramban, `desktop()`
 * mengembalikan null sehingga kode lama berjalan seperti biasa.
 * Implementasinya ada di electron/preload.cjs dan electron/main.cjs.
 */
export interface JembatanDesktop {
  platform: 'windows';
  muat(): Promise<string | null>;
  simpan(json: string): Promise<void>;
  hapus(): Promise<void>;
  /** Membuka jendela "Simpan sebagai". Mengembalikan lokasi file, atau null bila dibatalkan. */
  simpanFile(nama: string, data: Uint8Array): Promise<string | null>;
  cadanganTulis(nama: string, json: string): Promise<void>;
  cadanganDaftar(): Promise<string[]>;
  cadanganBaca(nama: string): Promise<string>;
}

export function desktop(): JembatanDesktop | null {
  return typeof window !== 'undefined' ? ((window as unknown as { bdDesktop?: JembatanDesktop }).bdDesktop ?? null) : null;
}

export const isDesktop = () => desktop() !== null;

/** Sebutan perangkat untuk teks di layar: "HP" di Android, "komputer" di Windows. */
export const PERANGKAT: 'HP' | 'komputer' = isDesktop() ? 'komputer' : 'HP';
