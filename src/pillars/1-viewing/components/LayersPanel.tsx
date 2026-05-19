import { useEffect, useState } from 'react';
import { Layers as LayersIcon } from 'lucide-react';
import { useStore } from '@/stores';

interface Layer {
  id: string;
  name: string;
  visible: boolean;
}

export function LayersPanel() {
  const doc = useStore((s) => s.doc);
  const [layers, setLayers] = useState<Layer[]>([]);
  const [config, setConfig] = useState<any>(null);

  useEffect(() => {
    if (!doc) return;
    doc.doc.getOptionalContentConfig().then((cfg: any) => {
      if (!cfg) return;
      setConfig(cfg);
      try {
        const ids: string[] = cfg.getOrder ? (cfg.getOrder() ?? []) : Object.keys(cfg.getGroups?.() ?? {});
        const groups = cfg.getGroups?.() ?? {};
        const flat = ids
          .map((g: any) => (typeof g === 'string' ? g : null))
          .filter((id: string | null): id is string => Boolean(id))
          .map((id) => ({
            id,
            name: groups[id]?.name ?? id,
            visible: !!cfg.isVisible(id),
          }));
        setLayers(flat);
      } catch {
        setLayers([]);
      }
    });
  }, [doc]);

  if (!doc) return null;

  return (
    <div className="h-full overflow-y-auto p-2 text-sm">
      {layers.length === 0 ? (
        <div className="text-center text-ink-400 p-6 flex flex-col items-center gap-2">
          <LayersIcon size={28} className="opacity-40" />
          <div>No optional content layers.</div>
        </div>
      ) : (
        <ul className="space-y-1">
          {layers.map((l) => (
            <li key={l.id} className="flex items-center gap-2 px-2 py-1 rounded hover:bg-ink-700">
              <input
                type="checkbox"
                checked={l.visible}
                onChange={(e) => {
                  l.visible = e.target.checked;
                  try {
                    config?.setVisibility(l.id, l.visible);
                  } catch {
                    /* noop */
                  }
                  setLayers([...layers]);
                }}
              />
              <span className="truncate">{l.name}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
