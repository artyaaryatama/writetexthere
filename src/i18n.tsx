import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { loadText, saveText } from './storage';

export type Locale = 'en' | 'id';

const en = {
  'nav.language': 'Switch language',
  'group.content': 'Content',
  'group.ratio': 'Card Ratio',
  'group.layout': 'Card layout',
  'group.show': 'Card Elements',
  'group.background': 'Image & avatar',
  'group.colors': 'Colors',
  'group.size': 'Size & dialog',
  'btn.chooseBg': 'CHOOSE BG',
  'btn.reset': 'RESET BACKGROUND',
  'btn.resetStyle': 'RESET STYLE',
  'btn.chooseAvatar': 'CHOOSE AVATAR',
  'btn.resetAvatar': 'RESET AVATAR',
  'btn.export': 'EXPORT AS PNG',
  'btn.exporting': 'EXPORTING...',
  'field.username': 'Name',
  'field.quote': 'Text',
  'field.time': 'Time',
  'btn.now': 'NOW',
  'field.quotePlaceholder': 'Write up here',
  'field.bgColor': 'Background Card',
  'field.avatarBg': 'Avatar background',
  'field.dialogBg': 'Dialog background',
  'field.borderColor': 'Border 2',
  'field.outlineColor': 'Border 1',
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
  'hint.imageFormats': 'Accepted image formats: PNG, JPG, WEBP, GIF.',
  'slider.zoom': 'Image zoom',
  'slider.avatarZoom': 'Avatar zoom',
  'slider.avatarX': 'Avatar Position X',
  'slider.avatarY': 'Avatar Position Y',
  'slider.x': 'Background Position X',
  'slider.y': 'Background Position Y',
  'slider.text': 'Text & name',
  'slider.avatar': 'Avatar size',
  'slider.time': 'Time size',
  'slider.box': 'Dialog box (Opacity)',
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
    "Your settings and images aren't saved to the server or your browser. So, when you refresh this page, all your changes will be lost.",
  'footer.feedback': 'Have any feedback?',
  'footer.share': 'Send it here',
  'footer.icons': 'Icons by',
};

type Key = keyof typeof en;

const id: Record<Key, string> = {
  'nav.language': 'Ganti bahasa',
  'group.content': 'Konten',
  'group.ratio': 'Ukuran',
  'group.layout': 'Layout',
  'group.show': 'Element-elemen',
  'group.background': 'Gambar & avatar',
  'group.colors': 'Warna',
  'group.size': 'Ukuran Teks',
  'btn.chooseBg': 'PILIH  BACKGROUND',
  'btn.reset': 'RESET BACKGROUND',
  'btn.resetStyle': 'RESET STYLE',
  'btn.chooseAvatar': 'PILIH AVATAR',
  'btn.resetAvatar': 'RESET AVATAR',
  'btn.export': 'EKSPOR PNG',
  'btn.exporting': 'MENGEKSPOR...',
  'field.username': 'Nama',
  'field.quote': 'Teks',
  'field.time': 'Waktu',
  'btn.now': 'SKRG',
  'field.quotePlaceholder': 'Tulis di sini',
  'field.bgColor': 'Warna background',
  'field.avatarBg': 'Background avatar',
  'field.dialogBg': 'Background dialog',
  'field.borderColor': 'Border 2',
  'field.outlineColor': 'Border 1',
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
  'hint.imageFormats': 'Format gambar yang didukung: PNG, JPG, WEBP, GIF.',
  'slider.zoom': 'Zoom gambar',
  'slider.avatarZoom': 'Zoom avatar',
  'slider.avatarX': 'Posisi X avatar',
  'slider.avatarY': 'Posisi Y avatar',
  'slider.x': 'Posisi X',
  'slider.y': 'Posisi Y',
  'slider.text': 'Teks Kutipan & nama',
  'slider.avatar': 'Ukuran avatar',
  'slider.time': 'Ukuran waktu',
  'slider.box': 'Kotak dialog (Transparansi)',
  'dialog.title': 'Kartu kutipan sudah terekspor.',
  'dialog.body': 'Pilih mau disimpan seperti apa kartu kutipanmu.',
  'dialog.close': 'Tutup pilihan ekspor',
  'dialog.download': 'DOWNLOAD',
  'dialog.copy': 'SALIN GAMBAR',
  'toast.invalidImage': 'Pilih file gambar yang valid',
  'toast.imageFailed': 'Gagal memproses gambar',
  'toast.avatarSet': 'Avatar ditambahkan',
  'toast.bgSet': 'Background ditambahkan ',
  'toast.exported': 'Kartu kutipan diekspor sebagai PNG',
  'toast.exportFailed': 'Gagal mengekspor gambar',
  'toast.download': 'Silahkan simpan gambar.',
  'toast.copyUnsupported': 'Browser ini tidak bisa menyalin gambar Gambar',
  'toast.pngCopied': 'Gambar disalin ke clipboard',
  'toast.copyFailed': 'Gagal menyalin gambar',
  'footer.about':
    'Semua pengaturan dan gambar yang kamu gunakan tidak disimpan di server maupun browser. Jadi, saat halaman ini di-refresh, semua perubahan yang sudah kamu buat akan hilang.',
  'footer.feedback': 'Punya saran atau kritik?',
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
