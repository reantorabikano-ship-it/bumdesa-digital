/** Dialog gaya iOS sebagai pengganti confirm()/prompt() bawaan browser. */
export interface DialogOpsi {
  judul: string;
  pesan?: string;
  ok?: string;
  batal?: string;
  bahaya?: boolean;
  /** bila diisi, dialog menampilkan kolom isian */
  input?: { placeholder?: string; sandi?: boolean; angka?: boolean; nilai?: string };
  /** hanya satu tombol (pemberitahuan) */
  info?: boolean;
}

export const dialog = $state<{ buka: (DialogOpsi & { selesai: (v: string | boolean | null) => void }) | null }>({ buka: null });

function tampil(o: DialogOpsi): Promise<string | boolean | null> {
  return new Promise((selesai) => {
    dialog.buka = { ...o, selesai: (v) => { dialog.buka = null; selesai(v); } };
  });
}

export const konfirmasi = (o: DialogOpsi) => tampil(o).then((v) => v === true);
export const tanya = (o: DialogOpsi) => tampil({ ...o, input: o.input ?? {} }).then((v) => (typeof v === 'string' ? v : null));
export const beritahu = (judul: string, pesan?: string) => tampil({ judul, pesan, info: true, ok: 'OK' }).then(() => undefined);
