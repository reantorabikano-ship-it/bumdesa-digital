/** Menyimpan & membagikan file (PDF, Excel, CSV, cadangan) secara offline. */
import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { desktop } from './desktop';

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] ?? '');
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
}

/**
 * Simpan lalu buka lembar "Bagikan" Android (WhatsApp, email, Drive lokal, Bluetooth, dll.).
 * Di Windows: jendela "Simpan sebagai", lalu folder tujuan dibuka di Explorer.
 * Mengembalikan lokasi file, atau string kosong bila pengguna membatalkan.
 */
export async function simpanDanBagikan(nama: string, data: Blob | string, mime: string): Promise<string> {
  const blob = typeof data === 'string' ? new Blob([data], { type: mime }) : data;
  const pc = desktop();
  if (pc) return (await pc.simpanFile(nama, new Uint8Array(await blob.arrayBuffer()))) ?? '';
  if (!Capacitor.isNativePlatform()) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = nama;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    return nama;
  }
  const base64 = await blobToBase64(blob);
  const res = await Filesystem.writeFile({ path: nama, data: base64, directory: Directory.Cache, recursive: true });
  await Share.share({ title: nama, url: res.uri, dialogTitle: 'Bagikan ' + nama });
  return res.uri;
}

/** Cadangan otomatis di penyimpanan internal aplikasi (menyimpan 4 versi terakhir). */
export async function cadanganInternal(nama: string, json: string): Promise<void> {
  const pc = desktop();
  if (pc) return pc.cadanganTulis(nama, json);
  if (!Capacitor.isNativePlatform()) return;
  await Filesystem.writeFile({ path: 'cadangan/' + nama, data: json, directory: Directory.Data, encoding: Encoding.UTF8, recursive: true });
  const list = await Filesystem.readdir({ path: 'cadangan', directory: Directory.Data });
  const files = list.files.map((f) => f.name).filter((n) => n.endsWith('.bumdesa')).sort();
  for (const old of files.slice(0, Math.max(0, files.length - 4))) await Filesystem.deleteFile({ path: 'cadangan/' + old, directory: Directory.Data });
}

export async function daftarCadanganInternal(): Promise<string[]> {
  const pc = desktop();
  if (pc) return pc.cadanganDaftar().catch(() => []);
  if (!Capacitor.isNativePlatform()) return [];
  try {
    const list = await Filesystem.readdir({ path: 'cadangan', directory: Directory.Data });
    return list.files.map((f) => f.name).sort().reverse();
  } catch {
    return [];
  }
}

export async function bacaCadanganInternal(nama: string): Promise<string> {
  const pc = desktop();
  if (pc) return pc.cadanganBaca(nama);
  const r = await Filesystem.readFile({ path: 'cadangan/' + nama, directory: Directory.Data, encoding: Encoding.UTF8 });
  return typeof r.data === 'string' ? r.data : await (r.data as Blob).text();
}

/** Memilih file dari HP lewat pemilih file bawaan. */
export function pilihFile(accept: string): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.onchange = () => resolve(input.files?.[0] ?? null);
    input.click();
  });
}
