// Hanya untuk teks. Jangan simpan gambar di sini.
export function loadText(key: string): string {
  try {
    return localStorage.getItem(key) ?? '';
  } catch {
    return '';
  }
}

export function saveText(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // penyimpanan tidak tersedia
  }
}
