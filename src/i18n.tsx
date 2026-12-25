import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { loadText, saveText } from './storage';

export type Locale = 'en' | 'id';

const en = {
  'nav.language': 'Switch language',
  'btn.chooseBg': 'CHOOSE BG',
  'btn.reset': 'RESET',
  'btn.chooseAvatar': 'CHOOSE AVATAR',
  'btn.resetAvatar': 'RESET AVATAR',
  'btn.copyText': 'COPY TEXT',
  'btn.copied': 'COPIED',
  'btn.export': 'EXPORT AS PNG',
  'btn.exporting': 'EXPORTING...',
  'field.username': 'Username',
  'field.handle': 'Handle',
  'field.quote': 'Quote',
  'field.quotePlaceholder': 'Write your quote here',
  'field.bgColor': 'Bg color',
  'ratio.landscape': 'Landscape 16:9',
  'ratio.square': 'Square 1:1',
  'ratio.portrait': 'Portrait 3:4',
  'layout.top-right': 'Top Right',
  'layout.left-tall': 'Left Tall',
  'layout.left-no-name': 'Left (No Name)',
  'layout.right-tall': 'Right Tall',
  'layout.top-center': 'Top Center',
  'show.avatar': 'Avatar',
  'show.name': 'Name',
  'show.time': 'Time',
  'hint.noAvatar': 'No avatar yet. Use Choose avatar to add one.',
  'slider.zoom': 'Image zoom',
  'slider.x': 'Position X',
  'slider.y': 'Position Y',
  'slider.text': 'Text & name',
  'slider.avatar': 'Avatar size',
  'slider.time': 'Time size',
  'slider.box': 'Dialog box',
  'dialog.title': 'PNG READY',
  'dialog.body': 'Choose what to do with your exported quote.',
  'dialog.close': 'Close export options',
  'dialog.download': 'DOWNLOAD PNG',
  'dialog.copy': 'COPY PNG',
  'toast.invalidImage': 'Choose an image file',
  'toast.imageFailed': 'Could not process that image',
  'toast.avatarSet': 'Avatar added',
  'toast.bgSet': 'Background added',
  'toast.textCopied': 'Quote text copied',
  'toast.exported': 'Quote card exported as PNG',
  'toast.exportFailed': 'Could not export the image',
  'toast.download': 'PNG download started',
  'toast.copyUnsupported': 'This browser cannot copy PNG images',
  'toast.pngCopied': 'PNG copied to clipboard',
  'toast.copyFailed': 'Could not copy the PNG',
  'footer.about':
    'writetexthere is still an experimental project. Your username, handle, and language are stored locally in this browser and are not synced to any server. Images are never saved, so your avatar and background reset when you reload the page.',
  'footer.feedback': 'Have any feedback?',
  'footer.share': 'Share it here',
  'footer.developed': 'Developed by',
  'footer.formerly': 'X, formerly Twitter',
  'footer.icons': 'Icons by',
};

type Key = keyof typeof en;

const id: Record<Key, string> = {
  'nav.language': 'Ganti bahasa',
  'btn.chooseBg': 'PILIH LATAR',
  'btn.reset': 'RESET',
  'btn.chooseAvatar': 'PILIH AVATAR',
  'btn.resetAvatar': 'RESET AVATAR',
  'btn.copyText': 'SALIN TEKS',
  'btn.copied': 'TERSALIN',
  'btn.export': 'EKSPOR PNG',
  'btn.exporting': 'MENGEKSPOR...',
  'field.username': 'Nama pengguna',
  'field.handle': 'Handle',
  'field.quote': 'Kutipan',
  'field.quotePlaceholder': 'Tulis kutipanmu di sini',
  'field.bgColor': 'Warna latar',
  'ratio.landscape': 'Lanskap 16:9',
  'ratio.square': 'Persegi 1:1',
  'ratio.portrait': 'Potret 3:4',
  'layout.top-right': 'Kanan Atas',
  'layout.left-tall': 'Kiri Tinggi',
  'layout.left-no-name': 'Kiri (Tanpa Nama)',
  'layout.right-tall': 'Kanan Tinggi',
  'layout.top-center': 'Tengah Atas',
  'show.avatar': 'Avatar',
  'show.name': 'Nama',
  'show.time': 'Waktu',
  'hint.noAvatar': 'Belum ada avatar. Tambahkan lewat Pilih avatar.',
  'slider.zoom': 'Zoom gambar',
  'slider.x': 'Posisi X',
  'slider.y': 'Posisi Y',
  'slider.text': 'Teks & nama',
  'slider.avatar': 'Ukuran avatar',
  'slider.time': 'Ukuran waktu',
  'slider.box': 'Kotak dialog',
  'dialog.title': 'PNG SIAP',
  'dialog.body': 'Pilih mau diapakan kartu kutipanmu.',
  'dialog.close': 'Tutup pilihan ekspor',
  'dialog.download': 'UNDUH PNG',
  'dialog.copy': 'SALIN PNG',
  'toast.invalidImage': 'Pilih file gambar yang valid',
  'toast.imageFailed': 'Gagal memproses gambar',
  'toast.avatarSet': 'Avatar dipasang',
  'toast.bgSet': 'Latar dipasang',
  'toast.textCopied': 'Teks kutipan disalin',
  'toast.exported': 'Kartu kutipan diekspor sebagai PNG',
  'toast.exportFailed': 'Gagal mengekspor gambar',
  'toast.download': 'Unduhan PNG dimulai',
  'toast.copyUnsupported': 'Browser ini tidak bisa menyalin gambar PNG',
  'toast.pngCopied': 'PNG disalin ke clipboard',
  'toast.copyFailed': 'Gagal menyalin PNG',
  'footer.about':
    'writetexthere masih proyek eksperimental. Nama pengguna, handle, dan pilihan bahasa disimpan di browser ini saja dan tidak disinkronkan ke server mana pun. Gambar tidak pernah disimpan, jadi avatar dan latar kembali ke awal saat halaman dimuat ulang.',
  'footer.feedback': 'Punya masukan?',
  'footer.share': 'Kirim di sini',
  'footer.developed': 'Dikembangkan oleh',
  'footer.formerly': 'X, dulu Twitter',
  'footer.icons': 'Ikon dari',
};

const dictionaries = { en, id };
const STORAGE_KEY = 'writetexthere_lang';

const I18nContext = createContext<{
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: Key) => string;
} | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<Locale>(() => (loadText(STORAGE_KEY) === 'id' ? 'id' : 'en'));

  useEffect(() => {
    saveText(STORAGE_KEY, locale);
    document.documentElement.lang = locale;
  }, [locale]);

  return (
    <I18nContext.Provider value={{ locale, setLocale, t: (key) => dictionaries[locale][key] }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used within an I18nProvider');
  return ctx;
}
