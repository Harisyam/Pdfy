import { useState, useRef } from 'react';
import { Button } from '@/ui/Button';
import { FileSignature, PenTool, Type, Upload, KeyRound } from 'lucide-react';
import { useStore } from '@/stores';
import { SignatureDialog } from './SignatureDialog';

type Mode = 'typed' | 'drawn' | 'image';

export function SignaturePanel() {
  const setActive = useStore((s) => s.setActiveTool);
  const toast = useStore((s) => s.toast);
  const [mode, setMode] = useState<Mode>('typed');
  const [text, setText] = useState('');
  const [certOpen, setCertOpen] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  return (
    <div className="p-3 space-y-3 text-[12px]">
      <div className="text-ink-300">Create your signature, then click in the document to place it.</div>
      <div className="flex gap-1">
        <ModeBtn icon={Type} label="Type" active={mode === 'typed'} onClick={() => setMode('typed')} />
        <ModeBtn icon={PenTool} label="Draw" active={mode === 'drawn'} onClick={() => setMode('drawn')} />
        <ModeBtn icon={Upload} label="Image" active={mode === 'image'} onClick={() => setMode('image')} />
      </div>

      {mode === 'typed' && (
        <input
          className="w-full bg-ink-800 border border-ink-700 rounded px-2 py-1 outline-none focus:border-accent-500"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Type your name"
        />
      )}
      {mode === 'drawn' && <DrawCanvas ref={canvasRef} />}

      <div className="mt-2 text-[11px] text-ink-400">
        Signature placement uses the stamp tool. Cryptographic signing (PAdES-B-T with soft cert) is available via Tools → Sign with cert.
      </div>

      <Button
        size="sm"
        variant="primary"
        onClick={() => {
          setActive('stamp');
          useStore.getState().setToolOption('stampId', 'sign-here');
          toast('Click a page to place your signature.', 'info');
        }}
      >
        <FileSignature size={12} /> Place visible signature
      </Button>

      <Button size="sm" variant="secondary" onClick={() => setCertOpen(true)}>
        <KeyRound size={12} /> Sign with certificate (.p12)
      </Button>

      {certOpen && <SignatureDialog open onOpenChange={setCertOpen} />}
    </div>
  );
}

function ModeBtn({ icon: Icon, label, active, onClick }: { icon: any; label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`flex-1 flex items-center justify-center gap-1 px-2 py-1.5 rounded text-[11px] border ${active ? 'border-accent-500 bg-accent-500/10 text-accent-300' : 'border-ink-700 hover:border-accent-400 text-ink-200'}`}
    >
      <Icon size={11} /> {label}
    </button>
  );
}

import { forwardRef, useEffect } from 'react';

const DrawCanvas = forwardRef<HTMLCanvasElement>(function DrawCanvas(_, ref) {
  useEffect(() => {
    const cnv = (ref as any).current as HTMLCanvasElement | null;
    if (!cnv) return;
    const ctx = cnv.getContext('2d')!;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    let drawing = false;
    const start = (e: MouseEvent) => {
      drawing = true;
      ctx.beginPath();
      ctx.moveTo(e.offsetX, e.offsetY);
    };
    const move = (e: MouseEvent) => {
      if (!drawing) return;
      ctx.lineTo(e.offsetX, e.offsetY);
      ctx.stroke();
    };
    const end = () => {
      drawing = false;
    };
    cnv.addEventListener('mousedown', start);
    cnv.addEventListener('mousemove', move);
    cnv.addEventListener('mouseup', end);
    cnv.addEventListener('mouseleave', end);
    return () => {
      cnv.removeEventListener('mousedown', start);
      cnv.removeEventListener('mousemove', move);
      cnv.removeEventListener('mouseup', end);
      cnv.removeEventListener('mouseleave', end);
    };
  }, [ref]);
  return <canvas ref={ref} width={240} height={70} className="w-full h-[70px] bg-ink-800 border border-ink-700 rounded" />;
});
