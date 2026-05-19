import { useStore } from '@/stores';
import { Type, CheckSquare, CircleDot, ListFilter, ListChecks, MousePointerClick, FileSignature, Trash2, Download, Upload } from 'lucide-react';
import { Button } from '@/ui/Button';
import { exportXfdf, importXfdf } from '../io/XfdfIo';

export function FormsPanel() {
  const fields = useStore((s) => s.forms.fields);
  const removeField = useStore((s) => s.removeField);
  const setActive = useStore((s) => s.setActiveTool);
  const list = Object.values(fields);

  return (
    <div className="flex flex-col h-full">
      <div className="p-3 border-b border-ink-700 grid grid-cols-2 gap-1">
        <FormButton icon={Type} label="Text" onClick={() => setActive('form-text')} />
        <FormButton icon={CheckSquare} label="Check" onClick={() => setActive('form-check')} />
        <FormButton icon={CircleDot} label="Radio" onClick={() => setActive('form-radio')} />
        <FormButton icon={ListFilter} label="Dropdown" onClick={() => setActive('form-dropdown')} />
        <FormButton icon={ListChecks} label="List" onClick={() => setActive('form-listbox')} />
        <FormButton icon={MousePointerClick} label="Button" onClick={() => setActive('form-button')} />
        <FormButton icon={FileSignature} label="Sign" onClick={() => setActive('form-signature')} />
      </div>

      <div className="flex-1 overflow-y-auto p-2 text-[12px]">
        {list.length === 0 ? (
          <div className="text-center text-ink-400 p-4">No form fields detected.</div>
        ) : (
          <ul className="space-y-1">
            {list.map((f) => (
              <li key={f.id} className="flex items-center justify-between rounded px-2 py-1 hover:bg-ink-700">
                <span className="truncate">
                  <span className="text-ink-400 text-[10px] uppercase mr-1">{f.type}</span>
                  {f.name}
                </span>
                <button className="text-ink-400 hover:text-red-400" onClick={() => removeField(f.id)}>
                  <Trash2 size={12} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="p-2 border-t border-ink-700 flex gap-2">
        <Button
          size="sm"
          variant="secondary"
          onClick={async () => {
            const blob = await exportXfdf();
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'form-data.xfdf';
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
          }}
        >
          <Download size={12} /> Export
        </Button>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            const input = document.createElement('input');
            input.type = 'file';
            input.accept = '.xfdf,.fdf,.xml';
            input.onchange = async () => {
              const f = input.files?.[0];
              if (!f) return;
              const text = await f.text();
              importXfdf(text);
            };
            input.click();
          }}
        >
          <Upload size={12} /> Import
        </Button>
      </div>
    </div>
  );
}

function FormButton({ icon: Icon, label, onClick }: { icon: any; label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex flex-col items-center gap-0.5 p-1.5 rounded hover:bg-ink-700 text-[10px]">
      <Icon size={14} />
      <span>{label}</span>
    </button>
  );
}
