/** Pindahkan elemen ke <body> agar posisi `fixed` tidak terpengaruh induknya. */
export function portal(node: HTMLElement) {
  document.body.appendChild(node);
  return { destroy: () => node.remove() };
}
