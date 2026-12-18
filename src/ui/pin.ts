export async function hashPin(pin: string): Promise<string> {
  const data = new TextEncoder().encode('bumdesa-digital:' + pin);
  if (globalThis.crypto?.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', data);
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  // cadangan untuk WebView lama tanpa SubtleCrypto
  let h = 2166136261;
  for (const b of data) h = Math.imul(h ^ b, 16777619);
  return 'fnv' + (h >>> 0).toString(16);
}
