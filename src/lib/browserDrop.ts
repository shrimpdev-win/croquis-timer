import type { ImageItem, ScanResult, SourceKind } from '../types/croquis';

export const SUPPORTED_IMAGE_ACCEPT = '.jpg,.jpeg,.png,.webp,.gif,.bmp,.avif';
const extensions = new Set(SUPPORTED_IMAGE_ACCEPT.split(','));
const UNSUP_EXT = /\.(heic|heif|psd|psb|tiff?|raw|cr2|nef|arw|dng|clip|kra|sai|sai2|ai|pdf|svg)$/i;

interface FileWithRel extends File {
  _rel?: string;
}

export function scanBrowserFiles(
  files: FileList | File[],
  includeSubfolders: boolean,
  fallbackName?: string,
  sourceKind: SourceKind = 'files',
  unreadableDirs = 0
): { result: ScanResult; objectUrls: string[] } {
  const list = Array.from(files || []) as FileWithRel[];
  const items: ImageItem[] = [];
  const objectUrls: string[] = [];
  const unsupSet = new Set<string>();
  let unsupportedCount = 0;
  let corruptCount = 0;

  const paths = list.map(file => file._rel || file.webkitRelativePath || file.name);
  try {
    for (const file of list) {
      const rel = file._rel || file.webkitRelativePath || file.name;
      const depth = rel.split('/').filter(Boolean).length;
      if (!includeSubfolders && depth > 2) continue;

      if (extensions.has(file.name.match(/\.[^.]+$/)?.[0].toLowerCase() ?? '')) {
        if (file.size === 0) {
          corruptCount++;
          continue;
        }
        const url = URL.createObjectURL(file);
        objectUrls.push(url);
        items.push({
          name: file.name,
          path: rel,
          rel,
          url,
        });
      } else if (UNSUP_EXT.test(file.name)) {
        unsupportedCount++;
        const ext = (file.name.match(/\.[^.]+$/)?.[0] || '').toLowerCase();
        if (ext) unsupSet.add(ext);
      }
    }
  } catch (error) {
    objectUrls.forEach(url => URL.revokeObjectURL(url));
    throw error;
  }

  items.sort((a, b) => a.rel.localeCompare(b.rel, undefined, { numeric: true }));

  const firstRel = (list[0]?._rel || list[0]?.webkitRelativePath || '').split('/')[0];
  const folderName = fallbackName || firstRel || list[0]?.name || '';

  return {
    result: {
      folderName,
      folderPath: '',
      sourceKind,
      sourcePaths: sourceKind === 'folder' ? [firstRel || folderName] : paths,
      unreadableDirs,
      images: items,
      unsupportedCount,
      unsupportedExts: Array.from(unsupSet).sort(),
      corruptCount,
    },
    objectUrls,
  };
}

interface EntryLike {
  isFile: boolean;
  isDirectory: boolean;
  name: string;
  file?: (ok: (f: File) => void, err?: () => void) => void;
  createReader?: () => {
    readEntries: (ok: (entries: EntryLike[]) => void, err?: () => void) => void;
  };
}

export async function extractBrowserDropFiles(
  dt: DataTransfer,
  includeSubfolders = true
): Promise<{ files: File[]; rootName?: string; sourceKind: SourceKind; unreadableDirs: number }> {
  const out: File[] = [];
  let unreadableDirs = 0;
  async function walk(entry: EntryLike, prefix: string): Promise<void> {
    if (entry.isFile && entry.file) {
      const file = await new Promise<File | null>(resolve => entry.file!(resolve, () => resolve(null)));
      if (file) {
        (file as FileWithRel)._rel = prefix + file.name;
        out.push(file);
      }
      return;
    }
    if (!entry.isDirectory || !entry.createReader || (prefix && !includeSubfolders)) return;
    try {
      const reader = entry.createReader();
      while (true) {
        const batch = await new Promise<EntryLike[]>((resolve, reject) => reader.readEntries(resolve, reject));
        if (!batch.length) return;
        for (const child of batch) await walk(child, prefix + entry.name + '/');
      }
    } catch {
      unreadableDirs++;
    }
  }

  const items = Array.from(dt.items || []);
  const entries: EntryLike[] = [];
  for (const it of items) {
    const raw = (it as unknown as { webkitGetAsEntry?: () => EntryLike | null }).webkitGetAsEntry?.();
    if (raw) entries.push(raw);
  }

  if (entries.length > 0) {
    for (const e of entries) {
      await walk(e, '');
    }
    const rootName = entries.length === 1 && entries[0].isDirectory ? entries[0].name : undefined;
    return { files: out, rootName, sourceKind: rootName ? 'folder' : 'files', unreadableDirs };
  }

  return { files: Array.from(dt.files || []), sourceKind: 'files', unreadableDirs };
}
