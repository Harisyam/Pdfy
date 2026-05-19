import { useEffect, useRef } from 'react';
import { Bold, Italic, Underline as UnderlineIcon, Strikethrough, AlignLeft, AlignCenter, AlignRight, AlignJustify, Type } from 'lucide-react';
import { FontPicker } from '@/ui/FontPicker';
import { ColorPalette } from '@/ui/ColorPalette';

export interface TextStyle {
  fontFamily: string;
  fontSize: number;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strikethrough: boolean;
  align: 'left' | 'center' | 'right' | 'justify';
  color: string;
}

interface Props {
  open: boolean;
  anchor: { x: number; y: number } | null;
  value: TextStyle;
  onChange: (next: TextStyle) => void;
}

const SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 32, 36, 48, 60, 72];

export function TextFormatToolbar({ open, anchor, value, onChange }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const update = (patch: Partial<TextStyle>) => onChange({ ...value, ...patch });

  // Reposition above the anchor
  useEffect(() => {
    if (!open || !anchor || !ref.current) return;
    const el = ref.current;
    el.style.left = `${anchor.x}px`;
    el.style.top = `${Math.max(8, anchor.y - el.offsetHeight - 12)}px`;
  }, [open, anchor]);

  if (!open || !anchor) return null;

  return (
    <div
      ref={ref}
      className="fixed z-[70] bg-ink-900/95 backdrop-blur border border-ink-700 rounded-lg shadow-2xl px-2 py-2 flex flex-wrap items-center gap-1 animate-fade-in"
      style={{ left: anchor.x, top: anchor.y - 60, maxWidth: 'min(720px, 90vw)' }}
      onMouseDown={(e) => e.preventDefault() /* keep editor focus */}
    >
      <div className="flex items-center gap-1 px-1">
        <Type size={12} className="text-ink-400" />
        <div className="w-32">
          <FontPicker value={value.fontFamily} onChange={(family) => update({ fontFamily: family })} />
        </div>
      </div>
      <Divider />
      <select
        value={value.fontSize}
        onChange={(e) => update({ fontSize: parseFloat(e.target.value) })}
        className="bg-ink-800 border border-ink-700 rounded px-1 py-1 outline-none text-[12px] w-16"
      >
        {SIZES.map((s) => (
          <option key={s} value={s}>{s}</option>
        ))}
      </select>
      <Divider />
      <ToggleBtn icon={Bold} active={value.bold} onClick={() => update({ bold: !value.bold })} label="Bold" />
      <ToggleBtn icon={Italic} active={value.italic} onClick={() => update({ italic: !value.italic })} label="Italic" />
      <ToggleBtn icon={UnderlineIcon} active={value.underline} onClick={() => update({ underline: !value.underline })} label="Underline" />
      <ToggleBtn icon={Strikethrough} active={value.strikethrough} onClick={() => update({ strikethrough: !value.strikethrough })} label="Strikethrough" />
      <Divider />
      <ToggleBtn icon={AlignLeft} active={value.align === 'left'} onClick={() => update({ align: 'left' })} label="Align left" />
      <ToggleBtn icon={AlignCenter} active={value.align === 'center'} onClick={() => update({ align: 'center' })} label="Align center" />
      <ToggleBtn icon={AlignRight} active={value.align === 'right'} onClick={() => update({ align: 'right' })} label="Align right" />
      <ToggleBtn icon={AlignJustify} active={value.align === 'justify'} onClick={() => update({ align: 'justify' })} label="Justify" />
      <Divider />
      <input
        type="color"
        value={value.color}
        onChange={(e) => update({ color: e.target.value })}
        className="w-7 h-7 bg-transparent rounded cursor-pointer"
        title="Text color"
      />
      <details className="relative">
        <summary className="list-none cursor-pointer px-2 py-1 rounded hover:bg-ink-700 text-[11px] text-ink-200">More colors…</summary>
        <div className="absolute top-full mt-1 left-0 z-10 bg-ink-900 border border-ink-700 rounded p-2 shadow-lg">
          <ColorPalette value={value.color} onChange={(c) => update({ color: c })} />
        </div>
      </details>
    </div>
  );
}

function Divider() {
  return <div className="h-5 w-px bg-ink-700 mx-1" />;
}

function ToggleBtn({ icon: Icon, active, onClick, label }: { icon: any; active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      onClick={onClick}
      title={label}
      aria-label={label}
      aria-pressed={active}
      className={`w-7 h-7 grid place-items-center rounded ${active ? 'bg-accent-500/30 text-accent-200' : 'text-ink-300 hover:bg-ink-700'}`}
    >
      <Icon size={13} />
    </button>
  );
}
