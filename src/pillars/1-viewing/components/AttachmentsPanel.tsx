import { useEffect, useState } from 'react';
import { Paperclip, Download } from 'lucide-react';
import { useStore } from '@/stores';
import type { AttachmentEntry } from '@/core/pdf/types';

export function AttachmentsPanel() {
  const doc = useStore((s) => s.doc);
  const [list, setList] = useState<AttachmentEntry[]>([]);

  useEffect(() => {
    if (!doc) return;
    doc.doc.getAttachments().then(setList);
  }, [doc]);

  if (!doc) return null;

  return (
    <div className="h-full overflow-y-auto p-2 text-sm">
      {list.length === 0 ? (
        <div className="text-center text-ink-400 p-6 flex flex-col items-center gap-2">
          <Paperclip size={28} className="opacity-40" />
          <div>No embedded files.</div>
        </div>
      ) : (
        <ul className="space-y-1">
          {list.map((a) => (
            <li key={a.name} className="flex items-center justify-between rounded px-2 py-1.5 hover:bg-ink-700">
              <span className="truncate">{a.name}</span>
              <button
                className="text-ink-300 hover:text-accent-300"
                onClick={() => {
                  const url = URL.createObjectURL(new Blob([a.data as BlobPart]));
                  const link = document.createElement('a');
                  link.href = url;
                  link.download = a.name;
                  link.click();
                  setTimeout(() => URL.revokeObjectURL(url), 1000);
                }}
                title="Download"
              >
                <Download size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
