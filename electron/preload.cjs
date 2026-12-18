/**
 * Jembatan aman antara halaman (dist/) dan sistem Windows.
 * Halaman hanya bisa memanggil fungsi di bawah ini lewat window.bdDesktop,
 * tidak punya akses langsung ke Node atau file lain.
 */
'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('bdDesktop', {
  platform: 'windows',
  muat: () => ipcRenderer.invoke('bd:muat'),
  simpan: (json) => ipcRenderer.invoke('bd:simpan', json),
  hapus: () => ipcRenderer.invoke('bd:hapus'),
  /** data: Uint8Array. Mengembalikan lokasi file, atau null bila dibatalkan. */
  simpanFile: (nama, data) => ipcRenderer.invoke('bd:simpanFile', nama, data),
  cadanganTulis: (nama, json) => ipcRenderer.invoke('bd:cadanganTulis', nama, json),
  cadanganDaftar: () => ipcRenderer.invoke('bd:cadanganDaftar'),
  cadanganBaca: (nama) => ipcRenderer.invoke('bd:cadanganBaca', nama),
});
