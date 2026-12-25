import React, { useState, useEffect, useRef } from 'react';
import {
  Check,
  Globe,
  DownloadSimple,
  Image as ImageIcon,
  ArrowCounterClockwise,
} from '@phosphor-icons/react';
import { toast } from 'sonner';
import { toPng } from 'html-to-image';
import { formatCardTime, nowInputValue } from './date';
import Footer from './Footer';
import { useI18n } from './i18n';
import { loadText, saveText } from './storage';
import { ColorPicker } from './ColorPicker';

// html-to-image serializes the DOM to an SVG <foreignObject> before
// rasterizing it. It can't resolve modern CSS color functions
// (oklch(), color(display-p3 ...), color-mix(), etc.) that Tailwind/shadcn
// theme tokens (bg-background, text-foreground, border-border, ...) expand
// to — it fails silently and you get a blank/transparent capture instead
// of an error. This walks the export clone and bakes every resolved color
// down to a plain rgb()/rgba() string that the library can actually read.
function sanitizeColorsForExport(root: HTMLElement) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const normalize = (value: string): string => {
    if (!value || value === 'transparent') return value;
    try {
      ctx.fillStyle = '#000000';
      ctx.fillStyle = value;
      return ctx.fillStyle;
    } catch {
      return value;
    }
  };

  const colorProps = [
    'color',
    'backgroundColor',
    'borderTopColor',
    'borderRightColor',
    'borderBottomColor',
    'borderLeftColor',
    'outlineColor',
    'textDecorationColor',
  ] as const;

  const elements: HTMLElement[] = [root, ...Array.from(root.querySelectorAll<HTMLElement>('*'))];

  elements.forEach((el) => {
    const computed = window.getComputedStyle(el);
    colorProps.forEach((prop) => {
      const value = computed[prop];
      if (value) {
        (el.style as any)[prop] = normalize(value);
      }
    });
  });
}

/**
 * Client-side downscaler for user-selected local background image.
 * Resizes large photos to a max dimension of 2000px on a hidden canvas,
 * returning a lightweight data URL.
 */
function downscaleLocalImage(file: File, maxDim: number = 2000): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let width = img.naturalWidth || img.width;
        let height = img.naturalHeight || img.height;

        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(e.target?.result as string);
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.88));
      };
      img.onerror = () => reject(new Error('Failed to load image for processing'));
      img.src = e.target?.result as string;
    };
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });
}

const RATIOS = {
  landscape: { w: 960, h: 540, label: 'Landscape 16:9' },
  square: { w: 640, h: 640, label: 'Square 1:1' },
  portrait: { w: 480, h: 640, label: 'Portrait 3:4' },
} as const;

const BOX = { border: '3px solid #fff', outline: '3px solid #000' } as const;
const btn =
  'inline-flex items-center justify-center gap-2 px-2.5 py-1.5 md:px-3 md:py-2 border border-border text-sm font-bold transition-none';
const chip = (active: boolean) => `${btn} ${active ? 'bg-accent text-accent-foreground' : 'bg-card hover:bg-secondary'}`;

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="break-inside-avoid border border-border bg-card p-3 md:p-4 space-y-3">
      <h2 className="m-0 text-base font-bold text-foreground">{title}</h2>
      {children}
    </section>
  );
}
const clamp = (n: number) => Math.min(100, Math.max(0, n));

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(0,0,0,${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)
    ? `rgba(0,0,0,${alpha})`
    : `rgba(${r},${g},${b},${alpha})`;
}

function Slider(props: {
  label: string; value: number; min: number; max: number; unit?: string;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block space-y-1 text-sm">
      <span className="flex justify-between gap-2">
        <span>{props.label}</span>
        <span className="text-muted-foreground">{Math.round(props.value)}{props.unit}</span>
      </span>
      <input
        type="range" min={props.min} max={props.max} value={props.value}
        onChange={(e) => props.onChange(Number(e.target.value))}
        className="block w-full h-[24px] cursor-pointer accent-[#db2777]"
      />
    </label>
  );
}

export default function QuotePage() {
  const { t, locale, setLocale } = useI18n();
  const cardRef = useRef<HTMLDivElement | null>(null);
  const mainImgRef = useRef<HTMLImageElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ x: number; y: number } | null>(null);
  const avatarDragRef = useRef<{ x: number; y: number } | null>(null);

  const [customText, setCustomText] = useState('');
  const [username, setUsername] = useState(() => loadText('writetexthere_username'));
  useEffect(() => saveText('writetexthere_username', username), [username]);
  const author = username.trim() || 'Your Name';

  // Gambar hanya disimpan di memori, hilang saat halaman dimuat ulang
  const [avatar, setAvatar] = useState('');

  function fileToDataUrl(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error ?? new Error('Failed to read file'));
      reader.readAsDataURL(file);
    });
  }

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error(t('toast.invalidImage'));
      return;
    }
    try {
      setAvatar(await fileToDataUrl(file));
      toast.success(t('toast.avatarSet'));
    } catch {
      toast.error(t('toast.imageFailed'));
    } finally {
      e.target.value = '';
    }
  };

  // Waktu kartu bisa diubah; default-nya waktu perangkat saat halaman dibuka
  const [time, setTime] = useState(nowInputValue);

  const [ratio, setRatio] = useState<keyof typeof RATIOS>('landscape');
  const [avatarLayout, setAvatarLayout] = useState<'top-right' | 'left-tall' | 'left-no-name' | 'right-tall' | 'top-center'>('top-right');
  const [show, setShow] = useState({ avatar: true, name: true, time: true });
  const [size, setSize] = useState({ text: 28, avatar: 128, time: 18 });
  const [avatarZoom, setAvatarZoom] = useState(100);
  const [avatarPos, setAvatarPos] = useState({ x: 50, y: 50 });
  const [bg, setBg] = useState({ zoom: 100, x: 50, y: 50 });
  const [fill, setFill] = useState('#000000');
  const [avatarBg, setAvatarBg] = useState('#000000');
  const [dialogBg, setDialogBg] = useState('#000000');
  const [borderColor, setBorderColor] = useState('#ffffff');
  const [outlineColor, setOutlineColor] = useState('#000000');
  const [boxOpacity, setBoxOpacity] = useState(92);
  const boxStyle = { border: `3px solid ${borderColor}`, outline: `3px solid ${outlineColor}` };
  const dialogBoxBg = hexToRgba(dialogBg, boxOpacity / 100);
  const [scale, setScale] = useState(1);
  const [natural, setNatural] = useState({ w: 0, h: 0 });

  const [bgSrc, setBgSrc] = useState<string>('/vcat.jpg');
  const [isCustomBg, setIsCustomBg] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportedPng, setExportedPng] = useState<string | null>(null);

  const { w: W, h: H } = RATIOS[ratio];

  // Kartu dirender di ukuran tetap lalu di-scale, jadi preview = hasil export
  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setScale(Math.min(el.clientWidth / W, (window.innerHeight * (window.matchMedia('(min-width: 1024px)').matches ? 0.65 : 0.34)) / H)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [W, H]);

  useEffect(() => {
    const img = new Image();
    img.onload = () => setNatural({ w: img.naturalWidth, h: img.naturalHeight });
    img.src = bgSrc;
  }, [bgSrc]);

  const cover = natural.w ? Math.max(W / natural.w, H / natural.h) * (bg.zoom / 100) : 0;
  const imgW = cover ? natural.w * cover : W;
  const imgH = cover ? natural.h * cover : H;

  const handleDrag = (e: React.PointerEvent) => {
    const last = dragRef.current;
    if (!last) return;
    const dx = (e.clientX - last.x) / scale;
    const dy = (e.clientY - last.y) / scale;
    dragRef.current = { x: e.clientX, y: e.clientY };
    setBg((b) => ({
      ...b,
      x: Math.abs(W - imgW) < 1 ? b.x : clamp(b.x + (dx / (W - imgW)) * 100),
      y: Math.abs(H - imgH) < 1 ? b.y : clamp(b.y + (dy / (H - imgH)) * 100),
    }));
  };

  const handleAvatarDrag = (e: React.PointerEvent) => {
    const last = avatarDragRef.current;
    if (!last) return;
    e.stopPropagation();
    const dx = (e.clientX - last.x) / scale;
    const dy = (e.clientY - last.y) / scale;
    avatarDragRef.current = { x: e.clientX, y: e.clientY };
    setAvatarPos((p) => ({
      x: clamp(p.x + (dx / size.avatar) * 100),
      y: clamp(p.y + (dy / size.avatar) * 100),
    }));
  };

  const renderAvatar = (extraStyle: React.CSSProperties) => {
    if (!show.avatar || !avatar) return null;
    return (
      <div
        onPointerDown={(e) => {
          e.stopPropagation();
          avatarDragRef.current = { x: e.clientX, y: e.clientY };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={handleAvatarDrag}
        onPointerUp={(e) => {
          e.stopPropagation();
          avatarDragRef.current = null;
        }}
        onPointerCancel={() => (avatarDragRef.current = null)}
        style={{
          ...boxStyle,
          flexShrink: 0,
          overflow: 'hidden',
          background: avatarBg,
          cursor: 'grab',
          touchAction: 'none',
          ...extraStyle,
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={avatar}
          alt={author}
          draggable={false}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            transform: `translate(${avatarPos.x - 50}%, ${avatarPos.y - 50}%) scale(${avatarZoom / 100})`,
            transformOrigin: 'center center',
          }}
        />
      </div>
    );
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error(t('toast.invalidImage'));
      return;
    }
    try {
      setBgSrc(await downscaleLocalImage(file));
      setBg({ zoom: 100, x: 50, y: 50 });
      setIsCustomBg(true);
      toast.success(t('toast.bgSet'));
    } catch (err: any) {
      toast.error(err.message || t('toast.imageFailed'));
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleResetBg = () => {
    setBgSrc('/vcat.jpg');
    setBg({ zoom: 100, x: 50, y: 50 });
    setIsCustomBg(false);
  };

  const handleResetStyle = () => {
    setShow({ avatar: true, name: true, time: true });
    setRatio('landscape');
    setAvatarLayout('top-right');
    setSize({ text: 28, avatar: 128, time: 18 });
    setAvatarZoom(100);
    setAvatarPos({ x: 50, y: 50 });
    setBg({ zoom: 100, x: 50, y: 50 });
    setFill('#000000');
    setAvatarBg('#000000');
    setDialogBg('#000000');
    setBorderColor('#ffffff');
    setOutlineColor('#000000');
    setBoxOpacity(92);
  };

  // High-resolution PNG Exporter via DOM capture (§9, §14b)
  const handleExportPNG = async () => {
    if (!cardRef.current) return;
    setExporting(true);
    const loadingToast = toast.custom(
      () => (
        <div className="flex items-center gap-3 text-sm">
          <img src="/nyan.gif" alt="" className="h-12 w-auto" />
          wait a sec nyaa~
        </div>
      ),
      { duration: Infinity },
    );
    // Beri waktu toast tampil sebelum proses capture yang berat
    const minDelay = new Promise((resolve) => setTimeout(resolve, 1500));
    await new Promise((resolve) => setTimeout(resolve, 300));

    try {
      // 1. Ensure fonts are fully loaded
      if (typeof document !== 'undefined' && document.fonts) {
        await document.fonts.ready;
      }

      // 2. Make sure the card's actual image has finished loading before we capture
      const mainImg = mainImgRef.current;
      if (mainImg && !(mainImg.complete && mainImg.naturalWidth > 0)) {
        await new Promise<void>((resolve) => {
          mainImg.addEventListener('load', () => resolve(), { once: true });
          mainImg.addEventListener('error', () => resolve(), { once: true });
        });
      }

      // 3. Keep the export clone inside an explicit viewport.
      const card = cardRef.current;
      const width = W;
      const height = H;
      const exportSurface = document.createElement('div');
      const exportCard = card.cloneNode(true) as HTMLDivElement;
      const surfacePadding = 0;

      // Host di luar layar supaya clone tidak terlihat di belakang navbar
      const exportHost = document.createElement('div');
      exportHost.style.position = 'fixed';
      exportHost.style.left = '-10000px';
      exportHost.style.top = '0';
      exportSurface.style.position = 'relative';
      exportSurface.style.width = `${Math.ceil(width) + surfacePadding * 2}px`;
      exportSurface.style.height = `${Math.ceil(height) + surfacePadding * 2}px`;
      exportSurface.style.padding = `${surfacePadding}px`;
      exportSurface.style.boxSizing = 'border-box';
      exportSurface.style.backgroundColor = '#000000';

      exportCard.style.width = `${Math.ceil(width)}px`;
      exportCard.style.height = `${Math.ceil(height)}px`;
      exportCard.style.maxWidth = 'none';
      exportCard.style.boxSizing = 'border-box';
      exportCard.style.flex = 'none';
      exportSurface.appendChild(exportCard);
      exportHost.appendChild(exportSurface);
      document.body.appendChild(exportHost);

      try {
        // 4. Bake theme colors down to plain rgb() on the clone only
        sanitizeColorsForExport(exportCard);

        const dataUrl = await toPng(exportSurface, {
          cacheBust: true,
          pixelRatio: 2,
          width: exportSurface.offsetWidth,
          height: exportSurface.offsetHeight,
          backgroundColor: '#000000',
        });
        await minDelay;
        setExportedPng(dataUrl);
        toast.success(t('toast.exported'));
      } finally {
        document.body.removeChild(exportHost);
      }
    } catch (err: any) {
      console.error('PNG export error:', err);
      toast.error(err.message || t('toast.exportFailed'));
    } finally {
      toast.dismiss(loadingToast);
      setExporting(false);
    }
  };

  const downloadExportedPng = () => {
    if (!exportedPng) return;
    const link = document.createElement('a');
    link.href = exportedPng;
    link.download = `writetexthere-${Date.now()}.png`;
    link.click();
    toast.success(t('toast.download'));
    setExportedPng(null);
  };

  const copyExportedPng = async () => {
    if (!exportedPng || !navigator.clipboard?.write || typeof ClipboardItem === 'undefined') {
      toast.error(t('toast.copyUnsupported'));
      return;
    }

    try {
      const response = await fetch(exportedPng);
      const blob = await response.blob();
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      toast.success(t('toast.pngCopied'));
      setExportedPng(null);
    } catch {
      toast.error(t('toast.copyFailed'));
    }
  };

  const exportButton = (className: string) => (
    <button type="button" onClick={handleExportPNG} disabled={exporting} className={`${btn} ${className} bg-primary text-primary-foreground hover:brightness-125 disabled:opacity-50`}>
            <DownloadSimple size={16} weight="bold" />
            {exporting ? t('btn.exporting') : `[${t('btn.export')}]`}
          </button>
  );

  return (
    <div className="w-full min-h-screen flex flex-col py-4 sm:py-6 gap-4 font-mono select-none">
      <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
      <input ref={avatarInputRef} type="file" accept="image/*" onChange={handleAvatarChange} className="hidden" />

      <header className="flex items-center justify-center lg:justify-start gap-3">
          <img src="/icon.png" alt="Logo writetexthere" className="w-10 h-10 md:w-12 md:h-12 border border-border" />
          <h1 className="m-0 text-2xl font-bold">writetexthere</h1>
      </header>

      <div className="w-full flex items-center justify-center lg:justify-between gap-2 flex-wrap">
        <button type="button" onClick={() => setLocale(locale === 'en' ? 'id' : 'en')} title={t('nav.language')} className={`${btn} bg-card hover:bg-secondary`}>
          <Globe size={16} /> {locale.toUpperCase()}
        </button>
        <div className="flex flex-wrap justify-center gap-2">
          <button type="button" onClick={() => fileInputRef.current?.click()} className={`${btn} bg-card hover:bg-secondary`}>
            <ImageIcon size={16} /> [{t('btn.chooseBg')}]
          </button>
          {isCustomBg && (
            <button type="button" onClick={handleResetBg} className={`${btn} bg-card hover:bg-secondary`}>
              <ArrowCounterClockwise size={15} /> {t('btn.reset')}
            </button>
          )}
          <button type="button" onClick={() => avatarInputRef.current?.click()} className={`${btn} bg-card hover:bg-secondary`}>
            <ImageIcon size={16} /> [{t('btn.chooseAvatar')}]
          </button>
          {exportButton('max-lg:!hidden')}
        </div>
      </div>

      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:items-start">
      {/* Preview */}
      <div className="contents lg:flex lg:flex-col lg:gap-4 lg:sticky lg:top-3 lg:min-w-0">
      <div className="sticky top-0 z-20 flex flex-col gap-2 bg-background py-2 border-b border-border lg:static lg:border-0 lg:py-0">
      <div ref={frameRef} className="w-full min-w-0 flex justify-center">
        <div style={{ width: W * scale, height: H * scale, overflow: 'hidden' }}>
          <div style={{ width: W, height: H, transform: `scale(${scale})`, transformOrigin: 'top left' }}>
            <div
              ref={cardRef}
              onPointerDown={(e) => {
                dragRef.current = { x: e.clientX, y: e.clientY };
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerMove={handleDrag}
              onPointerUp={() => (dragRef.current = null)}
              onPointerCancel={() => (dragRef.current = null)}
              style={{
                width: W, height: H, position: 'relative', overflow: 'hidden',
                background: fill, cursor: 'grab', touchAction: 'none',
                fontFamily: 'var(--font-sans), monospace',
                letterSpacing: '0.02em', lineHeight: 1.35,
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                ref={mainImgRef}
                src={bgSrc}
                alt=""
                draggable={false}
                style={{
                  position: 'absolute', maxWidth: 'none',
                  width: imgW, height: imgH,
                  left: (W - imgW) * (bg.x / 100), top: (H - imgH) * (bg.y / 100),
                }}
              />

              {/* Kotak dialog ala OMORI */}
              <div style={{ position: 'absolute', left: 18, right: 18, bottom: 18, color: '#fff' }}>
                {avatarLayout === 'top-right' && (
                  <>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12, marginBottom: 10 }}>
                      <div style={{ minWidth: 0 }}>
                        {show.name && (
                          <div style={{ ...boxStyle, background: dialogBoxBg, padding: '6px 16px', fontSize: size.text, lineHeight: 1.2, overflowWrap: 'anywhere' }}>
                            {author}
                          </div>
                        )}
                      </div>
                      {renderAvatar({ width: size.avatar, height: size.avatar })}
                    </div>
                    <div style={{ ...boxStyle, background: dialogBoxBg, minHeight: 112, padding: '14px 18px 10px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 8 }}>
                      <p style={{ margin: 0, fontSize: size.text, lineHeight: 1.3, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                        {customText || '...'}
                      </p>
                      {show.time && time && (
                        <span style={{ fontSize: size.time, color: '#cfcfcf' }}>{formatCardTime(time, locale)}</span>
                      )}
                    </div>
                  </>
                )}

                {avatarLayout === 'left-tall' && (
                  <div style={{ display: 'flex', alignItems: 'stretch', gap: 12 }}>
                    {renderAvatar({ width: size.avatar, minHeight: size.avatar })}
                    <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {show.name && (
                        <div style={{ ...boxStyle, alignSelf: 'flex-start', maxWidth: '100%', background: dialogBoxBg, padding: '6px 16px', fontSize: size.text, lineHeight: 1.2, overflowWrap: 'anywhere' }}>
                          {author}
                        </div>
                      )}
                      <div style={{ ...boxStyle, flex: 1, background: dialogBoxBg, minHeight: 112, padding: '14px 18px 10px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 8 }}>
                        <p style={{ margin: 0, fontSize: size.text, lineHeight: 1.3, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                          {customText || '...'}
                        </p>
                        {show.time && time && (
                          <span style={{ fontSize: size.time, color: '#cfcfcf' }}>{formatCardTime(time, locale)}</span>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {avatarLayout === 'left-no-name' && (
                  <div style={{ display: 'flex', alignItems: 'flex-end', gap: 12 }}>
                    {show.avatar && avatar && (
                      <div style={{ ...boxStyle, width: size.avatar, height: size.avatar, flexShrink: 0, overflow: 'hidden', background: avatarBg }}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={avatar} alt={author} draggable={false} style={{ width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${avatarZoom / 100})`, transformOrigin: 'center center' }} />
                      </div>
                    )}
                    <div style={{ ...boxStyle, flex: 1, minWidth: 0, background: dialogBoxBg, minHeight: 112, padding: '14px 18px 10px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 8 }}>
                      <p style={{ margin: 0, fontSize: size.text, lineHeight: 1.3, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                        {customText || '...'}
                      </p>
                      {show.time && time && (
                        <span style={{ fontSize: size.time, color: '#cfcfcf' }}>{formatCardTime(time, locale)}</span>
                      )}
                    </div>
                  </div>
                )}

                {avatarLayout === 'right-tall' && (
                  <div style={{ display: 'flex', alignItems: 'stretch', gap: 12 }}>
                    <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {show.name && (
                        <div style={{ ...boxStyle, alignSelf: 'flex-start', maxWidth: '100%', background: dialogBoxBg, padding: '6px 16px', fontSize: size.text, lineHeight: 1.2, overflowWrap: 'anywhere' }}>
                          {author}
                        </div>
                      )}
                      <div style={{ ...boxStyle, flex: 1, background: dialogBoxBg, minHeight: 112, padding: '14px 18px 10px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 8 }}>
                        <p style={{ margin: 0, fontSize: size.text, lineHeight: 1.3, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                          {customText || '...'}
                        </p>
                        {show.time && time && (
                          <span style={{ fontSize: size.time, color: '#cfcfcf' }}>{formatCardTime(time, locale)}</span>
                        )}
                      </div>
                    </div>
                    {renderAvatar({ width: size.avatar, minHeight: size.avatar })}
                  </div>
                )}

                {avatarLayout === 'top-center' && (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
                    {renderAvatar({ width: size.avatar, height: size.avatar, borderRadius: '9999px' })}
                    {show.name && (
                      <div style={{ ...boxStyle, maxWidth: '100%', background: dialogBoxBg, padding: '6px 16px', fontSize: size.text, lineHeight: 1.2, overflowWrap: 'anywhere', textAlign: 'center' }}>
                        {author}
                      </div>
                    )}
                    <div style={{ ...boxStyle, width: '100%', background: dialogBoxBg, minHeight: 112, padding: '14px 18px 10px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 8 }}>
                      <p style={{ margin: 0, fontSize: size.text, lineHeight: 1.3, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                        {customText || '...'}
                      </p>
                      {show.time && time && (
                        <span style={{ fontSize: size.time, color: '#cfcfcf' }}>{formatCardTime(time, locale)}</span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
      {exportButton('w-full lg:hidden')}
      </div>
      <div className="order-last lg:order-none flex flex-col gap-4">
        <button type="button" onClick={handleResetStyle} className={`${btn} w-full lg:hidden bg-card hover:bg-secondary`}>
          <ArrowCounterClockwise size={15} /> {t('btn.resetStyle')}
        </button>
        <Footer />
      </div>
      </div>
      <div className="w-full min-w-0 space-y-4 lg:space-y-0 lg:columns-2 lg:gap-4 lg:[&>section]:!mb-3">
        <Group title={t('group.content')}>
          <label className="block space-y-1 text-sm">
            <span>{t('field.username')}</span>
            <input
              value={username}
              maxLength={40}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Your Name"
              className="w-full min-w-0 p-2.5 bg-background border border-border text-base text-foreground select-text focus:outline-none focus:border-ring"
            />
          </label>
          <label className="block space-y-1 text-sm">
            <span>{t('field.quote')}</span>
            <textarea
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
              rows={4}
              placeholder={t('field.quotePlaceholder')}
              className="w-full p-2.5 bg-background border border-border text-base text-foreground select-text focus:outline-none focus:border-ring resize-y"
            />
          </label>
          <div className="space-y-1 text-sm">
            <label htmlFor="card-time">{t('field.time')}</label>
            <div className="flex flex-wrap gap-2">
              <input
                id="card-time"
                type="datetime-local"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="flex-1 min-w-0 p-2 bg-background border border-border text-sm text-foreground select-text focus:outline-none focus:border-ring"
              />
              <button type="button" onClick={() => setTime(nowInputValue())} className={`${btn} bg-card hover:bg-secondary`}>
                {t('btn.now')}
              </button>
            </div>
          </div>
        </Group>

        <Group title={t('group.show')}>
          <div className="grid grid-cols-3 gap-2">
            {(['avatar', 'name', 'time'] as const).map((k) => (
              <button
                key={k} type="button" aria-pressed={show[k]}
                onClick={() => setShow((s) => ({ ...s, [k]: !s[k] }))}
                className={chip(show[k])}
              >
                {show[k] && <Check size={16} weight="bold" />} {t(`show.${k}`)}
              </button>
            ))}
          </div>
          {show.avatar && !avatar && <p className="m-0 text-sm text-muted-foreground">{t('hint.noAvatar')}</p>}
        </Group>

        <Group title={t('group.ratio')}>
          <div className="grid grid-cols-3 gap-2">
            {(Object.keys(RATIOS) as (keyof typeof RATIOS)[]).map((k) => (
              <button key={k} type="button" aria-pressed={ratio === k} onClick={() => setRatio(k)} className={chip(ratio === k)}>
                {t(`ratio.${k}`)}
              </button>
            ))}
          </div>
        </Group>

        <Group title={t('group.layout')}>
          <div className="grid grid-cols-2 gap-2">
            {(['top-right', 'top-center', 'left-tall', 'right-tall', 'left-no-name'] as const).map((k) => (
              <button key={k} type="button" aria-pressed={avatarLayout === k} onClick={() => setAvatarLayout(k)} className={chip(avatarLayout === k)}>
                {t(`layout.${k}`)}
              </button>
            ))}
          </div>
        </Group>

        <button type="button" onClick={handleResetStyle} className={`${btn} w-full max-lg:!hidden mb-3 bg-card hover:bg-secondary`}>
          <ArrowCounterClockwise size={15} /> {t('btn.resetStyle')}
        </button>

        <Group title={t('group.background')}>
          <p className="m-0 text-xs text-muted-foreground">{t('hint.imageFormats')}</p>
          <Slider label={t('slider.zoom')} unit="%" min={50} max={300} value={bg.zoom} onChange={(zoom) => setBg((b) => ({ ...b, zoom }))} />
          <Slider label={t('slider.x')} min={0} max={100} value={bg.x} onChange={(x) => setBg((b) => ({ ...b, x }))} />
          <Slider label={t('slider.y')} min={0} max={100} value={bg.y} onChange={(y) => setBg((b) => ({ ...b, y }))} />
          <hr className="border-border" />
          <Slider label={t('slider.avatar')} unit="px" min={64} max={240} value={size.avatar} onChange={(avatar) => setSize((s) => ({ ...s, avatar }))} />
          <Slider label={t('slider.avatarZoom')} unit="%" min={50} max={300} value={avatarZoom} onChange={setAvatarZoom} />
          <Slider label={t('slider.avatarX')} min={0} max={100} value={avatarPos.x} onChange={(x) => setAvatarPos((p) => ({ ...p, x }))} />
          <Slider label={t('slider.avatarY')} min={0} max={100} value={avatarPos.y} onChange={(y) => setAvatarPos((p) => ({ ...p, y }))} />
        </Group>

        <Group title={t('group.colors')}>
          <ColorPicker label={t('field.bgColor')} value={fill} onChange={setFill} />
          <ColorPicker label={t('field.avatarBg')} value={avatarBg} onChange={setAvatarBg} />
          <ColorPicker label={t('field.dialogBg')} value={dialogBg} onChange={setDialogBg} />
          <ColorPicker label={t('field.outlineColor')} value={outlineColor} onChange={setOutlineColor} />
          <ColorPicker label={t('field.borderColor')} value={borderColor} onChange={setBorderColor} />
        </Group>

        <Group title={t('group.size')}>
          <Slider label={t('slider.text')} unit="px" min={16} max={56} value={size.text} onChange={(text) => setSize((s) => ({ ...s, text }))} />
          <Slider label={t('slider.time')} unit="px" min={12} max={30} value={size.time} onChange={(time) => setSize((s) => ({ ...s, time }))} />
          <Slider label={t('slider.box')} unit="%" min={40} max={100} value={boxOpacity} onChange={setBoxOpacity} />
        </Group>
      </div>
      </div>

      {exportedPng && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="export-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
        >
          <div className="w-full max-w-sm border-2 border-border bg-card p-5 shadow-window">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="export-dialog-title" className="font-bold text-foreground">{t('dialog.title')}</h2>
                <p className="mt-1 text-xs text-muted-foreground">{t('dialog.body')}</p>
              </div>
              <button
                type="button"
                onClick={() => setExportedPng(null)}
                aria-label={t('dialog.close')}
                className="border border-border px-2 py-1 text-xs font-bold hover:bg-secondary"
              >
                [X]
              </button>
            </div>
            <div className="mt-5 grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={downloadExportedPng}
                className="border border-border bg-primary px-3 py-2 text-xs font-bold text-primary-foreground hover:brightness-125"
              >
                [{t('dialog.download')}]
              </button>
              <button
                type="button"
                onClick={copyExportedPng}
                className="border border-border bg-card px-3 py-2 text-xs font-bold text-foreground hover:bg-secondary"
              >
                [{t('dialog.copy')}]
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
