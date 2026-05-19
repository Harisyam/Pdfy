import { useEffect, useState } from 'react';
import { FontRegistry, type FontEntry } from '@/core/fonts/FontRegistry';
import { Upload } from 'lucide-react';

interface Props {
  value: string;
  onChange: (family: string) => void;
}

export function FontPicker({ value, onChange }: Props) {
  const [families, setFamilies] = useState<string[]>([]);
  const [bump, setBump] = useState(0);

  useEffect(() => {
    setFamilies(FontRegistry.families());
  }, [bump]);

  async function uploadFont(file: File) {
    const data = await file.arrayBuffer();
    const entry: FontEntry = {
      id: file.name,
      family: file.name.replace(/\.(ttf|otf|woff2?)$/i, ''),
      weight: /bold/i.test(file.name) ? 'bold' : 'normal',
      style: /italic|oblique/i.test(file.name) ? 'italic' : 'normal',
      source: 'embedded',
      data,
    };
    FontRegistry.register(entry);
    setBump((b) => b + 1);
    onChange(entry.family);
  }

  return (
    <div className="flex items-center gap-1">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="bg-ink-800 border border-ink-700 rounded px-2 py-1 outline-none flex-1 text-[12px]"
      >
        {families.map((f) => (
          <option key={f} value={f}>{f}</option>
        ))}
      </select>
      <label className="p-1 rounded hover:bg-ink-700 cursor-pointer text-ink-300" title="Upload TTF/OTF">
        <Upload size={12} />
        <input
          type="file"
          accept=".ttf,.otf,.woff,.woff2"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) uploadFont(f);
            e.target.value = '';
          }}
        />
      </label>
    </div>
  );
}
