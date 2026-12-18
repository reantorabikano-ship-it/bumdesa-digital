import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';

export type Tema = 'otomatis' | 'terang' | 'gelap';

export const tema = $state<{ pilihan: Tema; gelap: boolean }>({
  pilihan: (localStorage.getItem('bd:tema') as Tema) || 'otomatis',
  gelap: false,
});

const mq = window.matchMedia('(prefers-color-scheme: dark)');

function terapkan() {
  const gelap = tema.pilihan === 'gelap' || (tema.pilihan === 'otomatis' && mq.matches);
  tema.gelap = gelap;
  const root = document.documentElement;
  root.dataset.theme = gelap ? 'dark' : 'light';
  root.style.colorScheme = gelap ? 'dark' : 'light';
  const bg = gelap ? '#000000' : '#F2F2F7';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg);
  if (Capacitor.isNativePlatform()) {
    StatusBar.setOverlaysWebView({ overlay: false }).catch(() => {});
    StatusBar.setStyle({ style: gelap ? Style.Dark : Style.Light }).catch(() => {});
    StatusBar.setBackgroundColor({ color: bg }).catch(() => {});
  }
}

export function setTema(t: Tema) {
  tema.pilihan = t;
  localStorage.setItem('bd:tema', t);
  terapkan();
}

export function initTema() {
  terapkan();
  mq.addEventListener?.('change', terapkan);
}
