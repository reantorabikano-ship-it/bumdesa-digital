import type { ISODate } from './types';

export const uid = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export const today = (): ISODate => {
  const d = new Date();
  return toISO(d);
};

export const toISO = (d: Date): ISODate =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const ym = (d: ISODate) => d.slice(0, 7);
export const year = (d: ISODate) => Number(d.slice(0, 4));

export function endOfMonth(ymStr: string): ISODate {
  const [y, m] = ymStr.split('-').map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return `${ymStr}-${String(last).padStart(2, '0')}`;
}

export function addMonths(ymStr: string, n: number): string {
  const [y, m] = ymStr.split('-').map(Number);
  const t = y * 12 + (m - 1) + n;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`;
}

export function monthsBetween(fromYm: string, toYm: string): number {
  const [y1, m1] = fromYm.split('-').map(Number);
  const [y2, m2] = toYm.split('-').map(Number);
  return (y2 - y1) * 12 + (m2 - m1);
}

export function daysBetween(a: ISODate, b: ISODate): number {
  return Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
}

export function dayBefore(d: ISODate): ISODate {
  return new Date(Date.parse(d) - 86400000).toISOString().slice(0, 10);
}

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
export const namaBulan = (m: number) => BULAN[m - 1];

export function tglIndo(d: ISODate): string {
  if (!d) return '';
  const [y, m, dd] = d.split('-').map(Number);
  return `${dd} ${BULAN[m - 1]} ${y}`;
}

export function rupiah(n: number, withPrefix = true): string {
  const v = Math.round(n || 0);
  const s = Math.abs(v).toLocaleString('id-ID');
  const body = withPrefix ? 'Rp' + s : s;
  return v < 0 ? `(${body})` : body;
}

/** "1.500.000" → 1500000 */
export const parseRupiah = (s: string | number): number =>
  typeof s === 'number' ? Math.round(s) : Number(String(s ?? '').replace(/[^0-9]/g, '')) || 0;

export const round = (n: number) => Math.round(n);
