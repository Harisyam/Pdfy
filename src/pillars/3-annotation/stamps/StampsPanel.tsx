import { useStore } from '@/stores';
import { BUILTIN_STAMPS } from './StampLibrary';

export function StampsPanel() {
  const setActive = useStore((s) => s.setActiveTool);
  const setOption = useStore((s) => s.setToolOption);
  const tool = useStore((s) => s.tool.active);
  const stampId = useStore((s) => s.tool.options.stampId);

  return (
    <div className="p-3 space-y-3">
      <div className="text-[11px] uppercase text-ink-400 tracking-wider">Standard</div>
      <div className="grid grid-cols-2 gap-2">
        {BUILTIN_STAMPS.filter((s) => s.category === 'standard').map((s) => (
          <button
            key={s.id}
            onClick={() => {
              setActive('stamp');
              setOption('stampId', s.id);
            }}
            className={`rounded border p-2 text-center transition-colors ${stampId === s.id && tool === 'stamp' ? 'border-accent-500 bg-accent-500/10' : 'border-ink-700 hover:border-accent-400'}`}
          >
            <div className="text-[10px] font-bold tracking-wider" style={{ color: s.color }}>
              {s.label}
            </div>
          </button>
        ))}
      </div>
      <div className="text-[11px] uppercase text-ink-400 tracking-wider mt-3">Sign here</div>
      <div className="grid grid-cols-2 gap-2">
        {BUILTIN_STAMPS.filter((s) => s.category === 'sign-here').map((s) => (
          <button
            key={s.id}
            onClick={() => {
              setActive('stamp');
              setOption('stampId', s.id);
            }}
            className="rounded border border-ink-700 p-2 text-center hover:border-accent-400"
          >
            <div className="text-[10px] font-bold tracking-wider" style={{ color: s.color }}>
              {s.label}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
