import React, { useState, useEffect, useRef } from 'react';
import {
  Copy,
  Check,
  DownloadSimple,
  Image as ImageIcon,
  ArrowCounterClockwise,
} from '@phosphor-icons/react';
import { toast } from 'sonner';
import { toPng } from 'html-to-image';
import { formatDateWITA } from './date';
import { useI18n } from './i18n';
import { loadText, saveText } from './storage';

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
  'inline-flex items-center gap-1.5 px-3 py-1.5 border border-border text-xs sm:text-sm font-bold transition-none';
const clamp = (n: number) => Math.min(100, Math.max(0, n));

function Slider(props: {
  label: string; value: number; min: number; max: number; unit?: string;
  onChange: (v: number) => void;
}) {
  return (
    <label className="flex items-center gap-2 text-xs">
      <span className="w-24 shrink-0">{props.label}</span>
      <input
        type="range" min={props.min} max={props.max} value={props.value}
        onChange={(e) => props.onChange(Number(e.target.value))}
        className="flex-1 min-w-0"
      />
      <span className="w-12 text-right">{Math.round(props.value)}{props.unit}</span>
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

  const [customText, setCustomText] = useState('');
  const [username, setUsername] = useState(() => loadText('writetexthere_username'));
  const [userHandle, setUserHandle] = useState(() => loadText('writetexthere_handle'));
  useEffect(() => saveText('writetexthere_username', username), [username]);
  useEffect(() => saveText('writetexthere_handle', userHandle), [userHandle]);
  const author = username.trim() || 'writetexthere';
  const handle = userHandle.trim() ? `@${userHandle.trim().replace(/^@+/, '')}` : '';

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

  const [now, setNow] = useState('');
  useEffect(() => setNow(new Date().toISOString()), []);
  const timestamp = now;

  const [ratio, setRatio] = useState<keyof typeof RATIOS>('landscape');
  const [avatarLayout, setAvatarLayout] = useState<'top-right' | 'left-tall' | 'left-no-name' | 'right-tall' | 'top-center'>('top-right');
  const [show, setShow] = useState({ avatar: true, name: true, time: true });
  const [size, setSize] = useState({ text: 28, avatar: 128, time: 18 });
  const [bg, setBg] = useState({ zoom: 100, x: 50, y: 50 });
  const [fill, setFill] = useState('#000000');
  const [boxOpacity, setBoxOpacity] = useState(92);
  const [scale, setScale] = useState(1);
  const [natural, setNatural] = useState({ w: 0, h: 0 });

  const [bgSrc, setBgSrc] = useState<string>('/vcat.jpg');
  const [isCustomBg, setIsCustomBg] = useState(false);
  const [copied, setCopied] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportedPng, setExportedPng] = useState<string | null>(null);

  const { w: W, h: H } = RATIOS[ratio];

  // Kartu dirender di ukuran tetap lalu di-scale, jadi preview = hasil export
  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setScale(Math.min(el.clientWidth / W, (window.innerHeight * 0.85) / H)));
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

  const handleCopy = () => {
    const shareText = `"${customText}"\n— ${author}${handle ? ` (${handle})` : ''}`;
    navigator.clipboard.writeText(shareText);
    setCopied(true);
    toast.success(t('toast.textCopied'));
    setTimeout(() => setCopied(false), 2500);
  };

  // High-resolution PNG Exporter via DOM capture (§9, §14b)
  const handleExportPNG = async () => {
    if (!cardRef.current) return;
    setExporting(true);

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

      exportSurface.style.position = 'fixed';
      exportSurface.style.left = '0';
      exportSurface.style.top = '0';
      exportSurface.style.zIndex = '-1';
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
      document.body.appendChild(exportSurface);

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
        setExportedPng(dataUrl);
        toast.success(t('toast.exported'));
      } finally {
        document.body.removeChild(exportSurface);
      }
    } catch (err: any) {
      console.error('PNG export error:', err);
      toast.error(err.message || t('toast.exportFailed'));
    } finally {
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

  return (
    <div className="ml-[calc(50%-50vw)] w-screen min-h-screen flex flex-col p-3 sm:p-6 gap-3 font-mono select-none">
      <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
      <input ref={avatarInputRef} type="file" accept="image/*" onChange={handleAvatarChange} className="hidden" />

      <div className="w-full flex items-start justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <img src="/icon.png" alt="" className="w-8 h-8 border border-border" />
          <h1 className="m-0 text-base font-bold">writetexthere</h1>
          <button type="button" onClick={() => setLocale(locale === 'en' ? 'id' : 'en')} title={t('nav.language')} className={`${btn} bg-card hover:bg-secondary`}>
            {locale.toUpperCase()}
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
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
          {avatar && (
            <button type="button" onClick={() => setAvatar('')} className={`${btn} bg-card hover:bg-secondary`}>
              <ArrowCounterClockwise size={15} /> {t('btn.resetAvatar')}
            </button>
          )}
          <button type="button" onClick={handleCopy} className={`${btn} bg-card hover:bg-secondary`}>
            {copied ? <Check size={16} weight="bold" /> : <Copy size={16} />}
            [{copied ? t('btn.copied') : t('btn.copyText')}]
          </button>
          <button type="button" onClick={handleExportPNG} disabled={exporting} className={`${btn} bg-primary text-primary-foreground hover:bg-accent hover:text-accent-foreground disabled:opacity-50`}>
            <DownloadSimple size={16} weight="bold" />
            {exporting ? t('btn.exporting') : `[${t('btn.export')}]`}
          </button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_420px] items-start">
      {/* Preview */}
      <div ref={frameRef} className="w-full min-w-0 flex justify-center lg:sticky lg:top-3">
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
                          <div style={{ ...BOX, background: `rgba(0,0,0,${boxOpacity / 100})`, padding: '6px 16px', fontSize: size.text, lineHeight: 1.2, overflowWrap: 'anywhere' }}>
                            {author}
                          </div>
                        )}
                      </div>
                      {show.avatar && avatar && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={avatar} alt={author} draggable={false} style={{ ...BOX, width: size.avatar, height: size.avatar, flexShrink: 0, objectFit: 'cover', background: '#000' }} />
                      )}
                    </div>
                    <div style={{ ...BOX, background: `rgba(0,0,0,${boxOpacity / 100})`, minHeight: 112, padding: '14px 18px 10px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 8 }}>
                      <p style={{ margin: 0, fontSize: size.text, lineHeight: 1.3, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                        {customText || '...'}
                      </p>
                      {show.time && timestamp && (
                        <span style={{ fontSize: size.time, color: '#cfcfcf' }}>{formatDateWITA(timestamp, locale)}</span>
                      )}
                    </div>
                  </>
                )}

                {avatarLayout === 'left-tall' && (
                  <div style={{ display: 'flex', alignItems: 'stretch', gap: 12 }}>
                    {show.avatar && avatar && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={avatar} alt={author} draggable={false} style={{ ...BOX, width: size.avatar, minHeight: size.avatar, flexShrink: 0, objectFit: 'cover', background: '#000' }} />
                    )}
                    <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {show.name && (
                        <div style={{ ...BOX, alignSelf: 'flex-start', maxWidth: '100%', background: `rgba(0,0,0,${boxOpacity / 100})`, padding: '6px 16px', fontSize: size.text, lineHeight: 1.2, overflowWrap: 'anywhere' }}>
                          {author}
                        </div>
                      )}
                      <div style={{ ...BOX, flex: 1, background: `rgba(0,0,0,${boxOpacity / 100})`, minHeight: 112, padding: '14px 18px 10px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 8 }}>
                        <p style={{ margin: 0, fontSize: size.text, lineHeight: 1.3, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                          {customText || '...'}
                        </p>
                        {show.time && timestamp && (
                          <span style={{ fontSize: size.time, color: '#cfcfcf' }}>{formatDateWITA(timestamp, locale)}</span>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {avatarLayout === 'left-no-name' && (
                  <div style={{ display: 'flex', alignItems: 'flex-end', gap: 12 }}>
                    {show.avatar && avatar && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={avatar} alt={author} draggable={false} style={{ ...BOX, width: size.avatar, height: size.avatar, flexShrink: 0, objectFit: 'cover', background: '#000' }} />
                    )}
                    <div style={{ ...BOX, flex: 1, minWidth: 0, background: `rgba(0,0,0,${boxOpacity / 100})`, minHeight: 112, padding: '14px 18px 10px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 8 }}>
                      <p style={{ margin: 0, fontSize: size.text, lineHeight: 1.3, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                        {customText || '...'}
                      </p>
                      {show.time && timestamp && (
                        <span style={{ fontSize: size.time, color: '#cfcfcf' }}>{formatDateWITA(timestamp, locale)}</span>
                      )}
                    </div>
                  </div>
                )}

                {avatarLayout === 'right-tall' && (
                  <div style={{ display: 'flex', alignItems: 'stretch', gap: 12 }}>
                    <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {show.name && (
                        <div style={{ ...BOX, alignSelf: 'flex-start', maxWidth: '100%', background: `rgba(0,0,0,${boxOpacity / 100})`, padding: '6px 16px', fontSize: size.text, lineHeight: 1.2, overflowWrap: 'anywhere' }}>
                          {author}
                        </div>
                      )}
                      <div style={{ ...BOX, flex: 1, background: `rgba(0,0,0,${boxOpacity / 100})`, minHeight: 112, padding: '14px 18px 10px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 8 }}>
                        <p style={{ margin: 0, fontSize: size.text, lineHeight: 1.3, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                          {customText || '...'}
                        </p>
                        {show.time && timestamp && (
                          <span style={{ fontSize: size.time, color: '#cfcfcf' }}>{formatDateWITA(timestamp, locale)}</span>
                        )}
                      </div>
                    </div>
                    {show.avatar && avatar && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={avatar} alt={author} draggable={false} style={{ ...BOX, width: size.avatar, minHeight: size.avatar, flexShrink: 0, objectFit: 'cover', background: '#000' }} />
                    )}
                  </div>
                )}

                {avatarLayout === 'top-center' && (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
                    {show.avatar && avatar && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={avatar} alt={author} draggable={false} style={{ ...BOX, width: size.avatar, height: size.avatar, borderRadius: '9999px', flexShrink: 0, objectFit: 'cover', background: '#000' }} />
                    )}
                    {show.name && (
                      <div style={{ ...BOX, maxWidth: '100%', background: `rgba(0,0,0,${boxOpacity / 100})`, padding: '6px 16px', fontSize: size.text, lineHeight: 1.2, overflowWrap: 'anywhere', textAlign: 'center' }}>
                        {author}
                      </div>
                    )}
                    <div style={{ ...BOX, width: '100%', background: `rgba(0,0,0,${boxOpacity / 100})`, minHeight: 112, padding: '14px 18px 10px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 8 }}>
                      <p style={{ margin: 0, fontSize: size.text, lineHeight: 1.3, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                        {customText || '...'}
                      </p>
                      {show.time && timestamp && (
                        <span style={{ fontSize: size.time, color: '#cfcfcf' }}>{formatDateWITA(timestamp, locale)}</span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="w-full min-w-0 space-y-3">
      <div className="grid gap-2 sm:grid-cols-2">
        {([
          ['username', t('field.username'), username, setUsername],
          ['handle', t('field.handle'), userHandle, setUserHandle],
        ] as const).map(([id, label, value, set]) => (
          <label key={id} className="flex min-w-0 flex-col gap-1 text-xs">
            {label}
            <input
              value={value}
              maxLength={40}
              onChange={(e) => set(e.target.value)}
              placeholder={id === 'handle' ? '@username' : 'writetexthere'}
              className="w-full min-w-0 p-2 bg-background border border-border text-sm text-foreground select-text focus:outline-none focus:border-accent"
            />
          </label>
        ))}
      </div>
      <textarea
        value={customText}
        onChange={(e) => setCustomText(e.target.value)}
        rows={5}
        placeholder={t('field.quotePlaceholder')}
        aria-label={t('field.quote')}
        className="w-full p-2.5 bg-background border border-border text-sm text-foreground focus:outline-none focus:border-accent resize-y"
      />

      {/* Pengaturan */}
      <div className="w-full border border-border bg-card p-3 space-y-3">
        <div className="flex flex-wrap gap-2">
          {(Object.keys(RATIOS) as (keyof typeof RATIOS)[]).map((k) => (
            <button key={k} type="button" aria-pressed={ratio === k} onClick={() => setRatio(k)} className={`${btn} ${ratio === k ? 'bg-accent text-accent-foreground' : 'bg-card'}`}>
              {t(`ratio.${k}`)}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['top-right', t('layout.top-right')],
              ['left-tall', t('layout.left-tall')],
              ['left-no-name', t('layout.left-no-name')],
              ['right-tall', t('layout.right-tall')],
              ['top-center', t('layout.top-center')],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              aria-pressed={avatarLayout === k}
              onClick={() => setAvatarLayout(k)}
              className={`${btn} ${avatarLayout === k ? 'bg-accent text-accent-foreground' : 'bg-card'}`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {([['avatar', t('show.avatar')], ['name', t('show.name')], ['time', t('show.time')]] as const).map(([k, label]) => (
            <button
              key={k} type="button" aria-pressed={show[k]}
              onClick={() => {
                if (k === 'time' && !show.time) setNow(new Date().toISOString());
                setShow((s) => ({ ...s, [k]: !s[k] }));
              }}
              className={`${btn} ${show[k] ? 'bg-accent text-accent-foreground' : 'bg-card'}`}
            >
              {show[k] && <Check size={14} weight="bold" />} {label}
            </button>
          ))}
        </div>
        {show.avatar && !avatar && <p className="text-xs text-muted-foreground">{t('hint.noAvatar')}</p>}

        <Slider label={t('slider.zoom')} unit="%" min={50} max={300} value={bg.zoom} onChange={(zoom) => setBg((b) => ({ ...b, zoom }))} />
        <Slider label={t('slider.x')} min={0} max={100} value={bg.x} onChange={(x) => setBg((b) => ({ ...b, x }))} />
        <Slider label={t('slider.y')} min={0} max={100} value={bg.y} onChange={(y) => setBg((b) => ({ ...b, y }))} />
        <Slider label={t('slider.text')} unit="px" min={16} max={56} value={size.text} onChange={(text) => setSize((s) => ({ ...s, text }))} />
        <Slider label={t('slider.avatar')} unit="px" min={64} max={240} value={size.avatar} onChange={(avatar) => setSize((s) => ({ ...s, avatar }))} />
        <Slider label={t('slider.time')} unit="px" min={12} max={30} value={size.time} onChange={(time) => setSize((s) => ({ ...s, time }))} />
        <Slider label={t('slider.box')} unit="%" min={40} max={100} value={boxOpacity} onChange={setBoxOpacity} />
        <label className="flex items-center gap-2 text-xs">
          <span className="w-24">{t('field.bgColor')}</span>
          <input type="color" value={fill} onChange={(e) => setFill(e.target.value)} />
        </label>
      </div>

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
                className="border border-border bg-primary px-3 py-2 text-xs font-bold text-primary-foreground hover:bg-accent hover:text-accent-foreground"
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
