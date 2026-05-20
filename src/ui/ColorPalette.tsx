// Acrobat / Word-style color swatch picker — 48 swatches across full hue range
// plus a native color picker for arbitrary colors and recently-used memory.

const SWATCHES = [
  // Grayscale row
  '#000000', '#1f2937', '#374151', '#4b5563', '#6b7280', '#9ca3af', '#d1d5db', '#ffffff',
  // Warm reds / pinks
  '#7f1d1d', '#b91c1c', '#dc2626', '#ef4444', '#f87171', '#fb7185', '#ec4899', '#f472b6',
  // Oranges / yellows
  '#9a3412', '#c2410c', '#ea580c', '#f97316', '#f59e0b', '#fbbf24', '#fde047', '#eab308',
  // Greens
  '#365314', '#4d7c0f', '#65a30d', '#84cc16', '#22c55e', '#16a34a', '#15803d', '#10b981',
  // Teals / cyans
  '#0f766e', '#14b8a6', '#06b6d4', '#0891b2', '#0ea5e9', '#0369a1', '#1d4ed8', '#3b82f6',
  // Purples
  '#312e81', '#4338ca', '#6366f1', '#8b5cf6', '#a855f7', '#9333ea', '#c026d3', '#d946ef',
];

const RECENT_KEY = 'pdfy:recent-colors';

function loadRecent(): string[] {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]').slice(0, 8);
  } catch {
    return [];
  }
}

function pushRecent(c: string) {
  try {
    const list = loadRecent().filter((x) => x.toLowerCase() !== c.toLowerCase());
    list.unshift(c);
    localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, 8)));
  } catch { /* ignore */ }
}

interface Props {
  value: string;
  onChange: (color: string) => void;
}

export function ColorPalette({ value, onChange }: Props) {
  const recent = loadRecent();
  function pick(c: string) {
    pushRecent(c);
    onChange(c);
  }
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-8 gap-1.5">
        {SWATCHES.map((c) => (
          <button
            key={c}
            aria-label={c}
            onClick={() => pick(c)}
            className={`w-6 h-6 rounded border transition-transform hover:scale-110 ${
              value.toLowerCase() === c.toLowerCase()
                ? 'border-accent-400 ring-2 ring-accent-500/40'
                : 'border-ink-700 hover:border-ink-500'
            }`}
            style={{ background: c }}
            title={c}
          />
        ))}
      </div>
      {recent.length > 0 && (
        <div>
          <div className="text-[10px] text-ink-400 mb-1 uppercase tracking-wider">Recent</div>
          <div className="grid grid-cols-8 gap-1.5">
            {recent.map((c) => (
              <button
                key={c}
                aria-label={c}
                onClick={() => pick(c)}
                className={`w-6 h-6 rounded border ${
                  value.toLowerCase() === c.toLowerCase() ? 'border-accent-400 ring-2 ring-accent-500/40' : 'border-ink-700 hover:border-ink-500'
                }`}
                style={{ background: c }}
                title={c}
              />
            ))}
          </div>
        </div>
      )}
      <div className="flex items-center gap-2 pt-1 border-t border-ink-700">
        <input
          type="color"
          value={value}
          onChange={(e) => pick(e.target.value)}
          className="w-7 h-7 bg-transparent cursor-pointer rounded"
          title="Custom color"
        />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={(e) => pick(e.target.value)}
          className="flex-1 bg-ink-800 border border-ink-700 rounded px-2 py-1 text-[11px] outline-none focus:border-accent-500 font-mono"
          placeholder="#000000"
        />
      </div>
    </div>
  );
}
