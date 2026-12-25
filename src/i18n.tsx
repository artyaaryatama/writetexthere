import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { loadText, saveText } from './storage';

export type Locale = 'en' | 'id';

const en = {
  'nav.language': 'Switch language',
  'group.content': 'Content',
  'group.ratio': 'Card shape',
  'group.layout': 'Card layout',
  'group.show': 'Show on card',
  'group.background': 'Image & avatar',
  'group.colors': 'Colors',
  'group.size': 'Size & dialog',
  'btn.chooseBg': 'CHOOSE BG',
  'btn.reset': 'RESET',
  'btn.chooseAvatar': 'CHOOSE AVATAR',
  'btn.resetAvatar': 'RESET AVATAR',
  'btn.export': 'EXPORT AS PNG',
  'btn.exporting': 'EXPORTING...',
  'field.username': 'Name',
  'field.quote': 'Text',
  'field.time': 'Time',
  'btn.now': 'NOW',
  'field.quotePlaceholder': 'Write up here',
  'field.bgColor': 'Bg color',
  'field.avatarBg': 'Avatar bg',
  'field.borderColor': 'Border color',
  'field.outlineColor': 'Outline color',
  'ratio.landscape': '16:9',
  'ratio.square': '1:1',
  'ratio.portrait': '3:4',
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
  'slider.avatarZoom': 'Avatar zoom',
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
  'toast.exported': 'Quote card exported as PNG',
  'toast.exportFailed': 'Could not export the image',
  'toast.download': 'PNG download started',
  'toast.copyUnsupported': 'This browser cannot copy PNG images',
  'toast.pngCopied': 'PNG copied to clipboard',
  'toast.copyFailed': 'Could not copy the PNG',
  'footer.about':
    'Your username and language are stored locally in this browser and are not synced to any server. Images are never saved, so your avatar and background reset when you reload the page.',
  'footer.feedback': 'Have any feedback?',
  'footer.share': 'Share it here',
  'footer.icons': 'Icons by',
};

type Key = keyof typeof en;

const id: Record<Key, string> = {
  'nav.language': 'Ganti bahasa',
  'group.content': 'Isi kutipan',
  'group.ratio': 'Bentuk kartu',
  'group.layout': 'Tata letak kartu',
  'group.show': 'Tampilkan di kartu',
  'group.background': 'Gambar & avatar',
  'group.colors': 'Warna',
  'group.size': 'Ukuran & dialog',
  'btn.chooseBg': 'PILIH LATAR',
  'btn.reset': 'RESET',
  'btn.chooseAvatar': 'PILIH AVATAR',
  'btn.resetAvatar': 'RESET AVATAR',
  'btn.export': 'EKSPOR PNG',
  'btn.exporting': 'MENGEKSPOR...',
  'field.username': 'Nama',
  'field.quote': 'Teks',
  'field.time': 'Waktu',
  'btn.now': 'SEKARANG',
  'field.quotePlaceholder': 'Tulis di sini',
  'field.bgColor': 'Warna latar',
  'field.avatarBg': 'Latar avatar',
  'field.borderColor': 'Warna border',
  'field.outlineColor': 'Warna outline',
  'ratio.landscape': '16:9',
  'ratio.square': '1:1',
  'ratio.portrait': '3:4',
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
  'slider.avatarZoom': 'Zoom avatar',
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
  'toast.exported': 'Kartu kutipan diekspor sebagai PNG',
  'toast.exportFailed': 'Gagal mengekspor gambar',
  'toast.download': 'Unduhan PNG dimulai',
  'toast.copyUnsupported': 'Browser ini tidak bisa menyalin gambar PNG',
  'toast.pngCopied': 'PNG disalin ke clipboard',
  'toast.copyFailed': 'Gagal menyalin PNG',
  'footer.about':
    'Nama pengguna dan pilihan bahasa disimpan di browser ini saja dan tidak disinkronkan ke server mana pun. Gambar tidak pernah disimpan, jadi avatar dan latar kembali ke awal saat halaman dimuat ulang.',
  'footer.feedback': 'Punya masukan?',
  'footer.share': 'Kirim di sini',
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
