// Origin Private File System spill for large temp buffers.
// Falls back gracefully when OPFS is unavailable.

const TMP_DIR = 'pdfy-tmp';

async function getRoot() {
  if (!('storage' in navigator) || !navigator.storage.getDirectory) return null;
  try {
    const root = await navigator.storage.getDirectory();
    return await root.getDirectoryHandle(TMP_DIR, { create: true });
  } catch {
    return null;
  }
}

export const OpfsSpill = {
  async write(id: string, data: ArrayBuffer | Uint8Array | Blob): Promise<boolean> {
    const dir = await getRoot();
    if (!dir) return false;
    try {
      const handle = await dir.getFileHandle(id, { create: true });
      const w = await handle.createWritable();
      await w.write(data instanceof Blob ? data : new Blob([data as BlobPart]));
      await w.close();
      return true;
    } catch {
      return false;
    }
  },
  async read(id: string): Promise<Blob | null> {
    const dir = await getRoot();
    if (!dir) return null;
    try {
      const handle = await dir.getFileHandle(id);
      return await handle.getFile();
    } catch {
      return null;
    }
  },
  async delete(id: string) {
    const dir = await getRoot();
    if (!dir) return;
    try {
      await dir.removeEntry(id);
    } catch {
      /* noop */
    }
  },
};
