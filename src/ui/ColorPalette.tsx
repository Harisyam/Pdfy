// Acrobat-style color swatch picker — 24 carefully chosen colors.

const SWATCHES = [
  '#000000', '#1f2937', '#374151', '#6b7280', '#9ca3af', '#d1d5db',
  '#dc2626', '#f97316', '#f59e0b', '#eab308', '#84cc16', '#22c55e',
  '#10b981', '#14b8a6', '#06b6d4', '#0ea5e9', '#3b82f6', '#6366f1',
  '#8b5cf6', '#a855f7', '#d946ef', '#ec4899', '#f43f5e', '#ffffff',
];

interface Props {
  value: string;
  onChange: (color: string) => void;
}

export function ColorPalette({ value, onChange }: Props) {
  return (
    <div className="grid grid-cols-6 gap-1.5">
      {SWATCHES.map((c) => (
        <button
          key={c}
          aria-label={c}
          onClick={() => onChange(c)}
          className={`w-6 h-6 rounded border ${value.toLowerCase() === c.toLowerCase() ? 'border-accent-400 ring-2 ring-accent-500/40' : 'border-ink-700 hover:border-ink-500'}`}
          style={{ background: c }}
        />
      ))}
    </div>
  );
}
