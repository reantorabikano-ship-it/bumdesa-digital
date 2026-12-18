import { BASE_ACCOUNTS, isRK, type Account } from './coa';
import type { AppData, ISODate, JournalLine, Transaksi } from './types';
import { PUSAT } from './types';

export function allAccounts(data: Pick<AppData, 'akunKustom'>): Account[] {
  const map = new Map<string, Account>();
  for (const a of BASE_ACCOUNTS) map.set(a.code, a);
  for (const a of data.akunKustom) map.set(a.code, a);
  return [...map.values()].sort((a, b) => cmpCode(a.code, b.code));
}

export function cmpCode(a: string, b: string): number {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 4; i++) if (pa[i] !== pb[i]) return pa[i] - pb[i];
  return 0;
}

export function accountIndex(data: Pick<AppData, 'akunKustom'>): Map<string, Account> {
  return new Map(allAccounts(data).map((a) => [a.code, a]));
}

/** Cakupan laporan: 'gabungan' (semua unit, akun RK dieliminasi) atau id unit (termasuk Kantor Pusat). */
export type Scope = 'gabungan' | string;

export interface LineRef extends JournalLine {
  tx: Transaksi;
}

export interface LineFilter {
  from?: ISODate;
  to?: ISODate;
  scope?: Scope;
  excludeJenis?: Transaksi['jenis'][];
}

export function* iterLines(data: AppData, f: LineFilter = {}): Generator<LineRef> {
  const scope = f.scope ?? 'gabungan';
  for (const tx of data.transaksi) {
    if (tx.batal) continue;
    if (f.from && tx.tanggal < f.from) continue;
    if (f.to && tx.tanggal > f.to) continue;
    if (f.excludeJenis && f.excludeJenis.includes(tx.jenis)) continue;
    for (const l of tx.lines) {
      if (scope === 'gabungan') {
        if (isRK(l.akun)) continue;
      } else if (l.unitId !== scope) continue;
      yield { ...l, tx };
    }
  }
}

/** Saldo bersih (debit - kredit) per akun. */
export function netByAccount(data: AppData, f: LineFilter = {}): Map<string, number> {
  const m = new Map<string, number>();
  for (const l of iterLines(data, f)) m.set(l.akun, (m.get(l.akun) ?? 0) + l.debit - l.kredit);
  return m;
}

/** Menjumlahkan saldo semua akun yang kodenya diawali prefix (mis. '1.1.01.' atau '4.'). */
export function sumPrefix(net: Map<string, number>, prefix: string): number {
  let s = 0;
  for (const [k, v] of net) if (k.startsWith(prefix)) s += v;
  return s;
}

/** Prefix kode untuk header (mis. 1.1.01.00 → '1.1.01.', 1.1.00.00 → '1.1.', 1.0.00.00 → '1.'). */
export function headerPrefix(code: string): string {
  const [g, b, k, o] = code.split('.');
  if (o !== '00') return code;
  if (k !== '00') return `${g}.${b}.${k}.`;
  if (b !== '0') return `${g}.${b}.`;
  return `${g}.`;
}

export function unitName(data: AppData, id: string): string {
  if (id === PUSAT) return data.unit.find((u) => u.id === PUSAT)?.nama ?? 'Kantor Pusat';
  return data.unit.find((u) => u.id === id)?.nama ?? id;
}

export const isBalanced = (lines: JournalLine[]) =>
  Math.abs(lines.reduce((s, l) => s + l.debit - l.kredit, 0)) < 0.5;
