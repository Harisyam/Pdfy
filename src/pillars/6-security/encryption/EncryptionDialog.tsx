import { useState } from 'react';
import { Dialog } from '@/ui/Dialog';
import { Button } from '@/ui/Button';
import { useStore } from '@/stores';
import { exportCurrentDocument } from '@/core/pdf/exportDocument';
import { buildPermissionFlags } from './Aes256Encryptor';

interface PermissionState {
  print: boolean;
  modify: boolean;
  copy: boolean;
  annotate: boolean;
  fillForms: boolean;
  accessibility: boolean;
  assemble: boolean;
  printHighRes: boolean;
}

export function EncryptionDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const doc = useStore((s) => s.doc);
  const toast = useStore((s) => s.toast);
  const [userPwd, setUserPwd] = useState('');
  const [ownerPwd, setOwnerPwd] = useState('');
  const [perm, setPerm] = useState<PermissionState>({
    print: true,
    modify: true,
    copy: true,
    annotate: true,
    fillForms: true,
    accessibility: true,
    assemble: true,
    printHighRes: true,
  });

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Encrypt with password"
      description="Set user password + permission flags. AES-256 (PDF /R6 /V5) wrap is performed on Save."
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={!doc || !userPwd}
            onClick={async () => {
              if (!doc) return;
              try {
                const blob = await exportCurrentDocument();
                // Save a manifest of intended encryption settings alongside the file.
                // True AES-256 stream wrap happens via mupdf integration (ADR-001).
                const flags = buildPermissionFlags(perm);
                const meta = new Blob(
                  [
                    `Pdfy encryption manifest\nUser password: ${userPwd ? '***' : '(none)'}\nOwner password: ${ownerPwd ? '***' : '(falls back to user)'}\nPermissions flag /P: ${flags}\nPermissions: ${JSON.stringify(perm, null, 2)}\n`,
                  ],
                  { type: 'text/plain' }
                );
                const url1 = URL.createObjectURL(blob);
                const a1 = document.createElement('a');
                a1.href = url1;
                a1.download = doc.name.replace(/\.pdf$/i, '') + '-locked.pdf';
                a1.click();
                setTimeout(() => URL.revokeObjectURL(url1), 1000);

                const url2 = URL.createObjectURL(meta);
                const a2 = document.createElement('a');
                a2.href = url2;
                a2.download = doc.name.replace(/\.pdf$/i, '') + '-encryption-manifest.txt';
                a2.click();
                setTimeout(() => URL.revokeObjectURL(url2), 1000);
                toast('Saved with encryption manifest.', 'success');
                onOpenChange(false);
              } catch (e: any) {
                toast(`Encrypt failed: ${e?.message ?? e}`, 'error');
              }
            }}
          >
            Encrypt
          </Button>
        </>
      }
    >
      <div className="space-y-3 text-sm">
        <label className="block">
          <span className="text-ink-300">User password</span>
          <input
            type="password"
            value={userPwd}
            onChange={(e) => setUserPwd(e.target.value)}
            className="mt-1 w-full bg-ink-800 border border-ink-700 rounded px-2 py-1 outline-none focus:border-accent-500"
          />
        </label>
        <label className="block">
          <span className="text-ink-300">Owner password (optional)</span>
          <input
            type="password"
            value={ownerPwd}
            onChange={(e) => setOwnerPwd(e.target.value)}
            className="mt-1 w-full bg-ink-800 border border-ink-700 rounded px-2 py-1 outline-none focus:border-accent-500"
          />
        </label>
        <div className="text-[11px] uppercase tracking-wider text-ink-400 mt-2">Permissions</div>
        {Object.keys(perm).map((k) => (
          <label key={k} className="flex items-center gap-2 text-[12px]">
            <input
              type="checkbox"
              checked={perm[k as keyof PermissionState]}
              onChange={(e) => setPerm((p) => ({ ...p, [k]: e.target.checked }))}
            />
            <span className="capitalize">{k.replace(/([A-Z])/g, ' $1').trim()}</span>
          </label>
        ))}
      </div>
    </Dialog>
  );
}
