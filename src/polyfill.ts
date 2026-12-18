/* Polyfill kecil agar tetap jalan di WebView Android lama (Android 7–9 yang WebView-nya belum diperbarui). */
/* eslint-disable @typescript-eslint/no-explicit-any */
const AP = Array.prototype as any;
if (!AP.at) AP.at = function (this: any[], i: number) { i = Math.trunc(i) || 0; if (i < 0) i += this.length; return this[i]; };
if (!AP.findLast) AP.findLast = function (this: any[], f: (v: any, i: number, a: any[]) => boolean) { for (let i = this.length - 1; i >= 0; i--) if (f(this[i], i, this)) return this[i]; return undefined; };
if (!AP.findLastIndex) AP.findLastIndex = function (this: any[], f: (v: any, i: number, a: any[]) => boolean) { for (let i = this.length - 1; i >= 0; i--) if (f(this[i], i, this)) return i; return -1; };
if (!AP.flat) AP.flat = function (this: any[], d = 1): any[] { return d < 1 ? this.slice() : this.reduce((a: any[], v: any) => a.concat(Array.isArray(v) ? v.flat(d - 1) : v), []); };
if (!AP.flatMap) AP.flatMap = function (this: any[], f: any, t?: any) { return this.map(f, t).flat(); };
const SP = String.prototype as any;
if (!SP.at) SP.at = function (this: string, i: number) { i = Math.trunc(i) || 0; if (i < 0) i += this.length; return this.charAt(i) || undefined; };
if (!SP.replaceAll) SP.replaceAll = function (this: string, a: any, b: any) { return a instanceof RegExp ? this.replace(a, b) : this.split(a).join(typeof b === 'function' ? b(a) : b); };
const O = Object as any;
if (!O.hasOwn) O.hasOwn = (o: object, k: PropertyKey) => Object.prototype.hasOwnProperty.call(o, k);
if (!O.fromEntries) O.fromEntries = (it: Iterable<[PropertyKey, any]>) => { const o: any = {}; for (const [k, v] of it) o[k] = v; return o; };
const G = globalThis as any;
if (!G.queueMicrotask) G.queueMicrotask = (cb: () => void) => Promise.resolve().then(cb).catch((e) => setTimeout(() => { throw e; }));
if (!G.structuredClone) G.structuredClone = (v: any) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
export {};
