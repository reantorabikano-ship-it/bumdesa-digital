export type Tab = 'beranda' | 'catat' | 'laporan' | 'lainnya';

export const nav = $state<{ tab: Tab; stack: { screen: string; params?: Record<string, unknown> }[]; rev: number; catatArah: 'masuk' | 'keluar' | 'lainnya' | null }>({ tab: 'beranda', stack: [], rev: 0, catatArah: null });

export function go(tab: Tab) {
  nav.tab = tab;
  nav.stack = [];
  nav.rev++; // menekan menu yang sama = kembali ke awal menu itu
  window.scrollTo(0, 0);
}

export function push(screen: string, params?: Record<string, unknown>) {
  nav.stack = [...nav.stack, { screen, params }];
  window.scrollTo(0, 0);
}

export function back() {
  nav.stack = nav.stack.slice(0, -1);
}

export const current = () => nav.stack.at(-1);

/** Buka menu Catat langsung pada Uang Masuk / Uang Keluar. */
export function catat(arah: 'masuk' | 'keluar' | 'lainnya' | null = null) {
  nav.catatArah = arah;
  go('catat');
}
