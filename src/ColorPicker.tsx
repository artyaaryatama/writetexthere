import { useRef } from 'react';

interface ColorPickerProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
}

/**
 * Lightweight Untitled UI-style color picker:
 * clickable color swatch + hex input, backed by the native color input.
 */
export function ColorPicker({ label, value, onChange }: ColorPickerProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);

  const handleHexChange = (raw: string) => {
    const cleaned = raw.startsWith('#') ? raw : `#${raw}`;
    if (/^#[0-9a-fA-F]{0,6}$/.test(cleaned)) {
      onChange(cleaned);
    }
  };

  return (
    <div className="flex items-center justify-between gap-3 text-sm">
      <span className="text-foreground">{label}</span>
      <div className="flex items-center border border-border bg-background px-2 py-1 gap-2 focus-within:border-ring">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          aria-label={label}
          className="w-5 h-5 shrink-0 border border-border cursor-pointer"
          style={{ backgroundColor: value }}
        />
        <input
          ref={inputRef}
          type="color"
          value={/^#[0-9a-fA-F]{6}$/.test(value) ? value : '#000000'}
          onChange={(e) => onChange(e.target.value)}
          className="sr-only"
          tabIndex={-1}
        />
        <input
          type="text"
          value={value.toUpperCase()}
          onChange={(e) => handleHexChange(e.target.value)}
          maxLength={7}
          spellCheck={false}
          className="w-[4.5rem] bg-transparent text-xs font-mono text-foreground focus:outline-none select-text"
        />
      </div>
    </div>
  );
}
