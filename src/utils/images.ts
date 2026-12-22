import imagesSeed from '../seed/images.json';
import { readStorageItem, writeStorageItem } from '../storage/seedReconciler';
import type { ImageSeedCatalog } from '../types/common.types';

const catalog = (imagesSeed ?? {}) as Partial<ImageSeedCatalog>;
const FILE_CACHE_STORAGE_KEY = 'cgms_file_delivery_cache';

let memoryFileMap: Record<string, string> = loadFileCache();
const protectedMemoryMap: Record<string, { dataUrl: string; mimeType: string; fileName: string }> = {};
const inFlightProtectedRequests = new Map<
  string,
  Promise<{ ok: boolean; dataUrl?: string; mimeType?: string; fileName?: string; error?: string }>
>();

function loadFileCache(): Record<string, string> {
  try {
    const raw = readStorageItem(FILE_CACHE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function saveFileCache(map: Record<string, string>): void {
  try {
    writeStorageItem(FILE_CACHE_STORAGE_KEY, JSON.stringify(map), true);
  } catch {
    // Ignore storage quota errors
  }
}

export function syncImageCacheWithServer(
  activeFileMap?: Record<string, string>,
  deletedFileIds?: string[]
): void {
  let changed = false;

  if (Array.isArray(deletedFileIds) && deletedFileIds.length > 0) {
    for (const delId of deletedFileIds) {
      if (delId in memoryFileMap) {
        delete memoryFileMap[delId];
        changed = true;
      }
    }
  }

  if (activeFileMap && typeof activeFileMap === 'object') {
    for (const [id, dataUrl] of Object.entries(activeFileMap)) {
      if (dataUrl && memoryFileMap[id] !== dataUrl) {
        memoryFileMap[id] = dataUrl;
        changed = true;
      }
    }
  }

  if (changed) {
    saveFileCache(memoryFileMap);
  }
}

export function resolveImageById(idOrUrl: string): { url: string; alt: string } | null {
  if (!idOrUrl) return null;

  const cleanId = idOrUrl.startsWith('gas-file://')
    ? idOrUrl.slice('gas-file://'.length)
    : idOrUrl;

  if (protectedMemoryMap[cleanId]?.dataUrl) {
    return { url: protectedMemoryMap[cleanId].dataUrl, alt: '' };
  }

  if (memoryFileMap[cleanId]) {
    return { url: memoryFileMap[cleanId], alt: '' };
  }

  if (idOrUrl.startsWith('data:') || idOrUrl.startsWith('blob:') || idOrUrl.startsWith('http')) {
    return { url: idOrUrl, alt: '' };
  }

  const all = [
    ...(catalog?.banners ?? []),
    ...(catalog?.news ?? []),
    ...(catalog?.avatars ?? []),
    ...(catalog?.evidence ?? []),
  ];
  const found = all.find((item) => item?.id === cleanId);
  return found ? { url: found.url, alt: found.alt } : null;
}

export function getBannerImages() {
  return catalog?.banners ?? [];
}

export function getNewsImages() {
  return catalog?.news ?? [];
}

export function getAvatarImages() {
  return catalog?.avatars ?? [];
}

export function clearProtectedImageCache(): void {
  for (const key of Object.keys(protectedMemoryMap)) {
    delete protectedMemoryMap[key];
  }
  inFlightProtectedRequests.clear();
}

export async function fetchProtectedFileDataUrl(
  idOrUrl: string,
  sessionId: string | null
): Promise<{ ok: boolean; dataUrl?: string; mimeType?: string; fileName?: string; error?: string }> {
  if (!idOrUrl) return { ok: false, error: 'Missing file identifier' };
  const cleanId = idOrUrl.startsWith('gas-file://')
    ? idOrUrl.slice('gas-file://'.length)
    : idOrUrl;

  if (protectedMemoryMap[cleanId]?.dataUrl) {
    return { ok: true, ...protectedMemoryMap[cleanId] };
  }

  if (memoryFileMap[cleanId]) {
    return { ok: true, dataUrl: memoryFileMap[cleanId] };
  }

  if (idOrUrl.startsWith('data:') || idOrUrl.startsWith('blob:') || idOrUrl.startsWith('http')) {
    return { ok: true, dataUrl: idOrUrl };
  }

  const localSeed = resolveImageById(cleanId);
  if (localSeed?.url) {
    return { ok: true, dataUrl: localSeed.url };
  }

  const existingPromise = inFlightProtectedRequests.get(cleanId);
  if (existingPromise) {
    return existingPromise;
  }

  const runner = (window as unknown as {
    google?: {
      script?: {
        run?: {
          withSuccessHandler: (cb: (res: unknown) => void) => {
            withFailureHandler: (err: (e: unknown) => void) => {
              getProtectedFileDataUrl?: (fileId: string, sid: string | null) => void;
            };
          };
        };
      };
    };
  }).google?.script?.run;

  if (!runner) {
    return { ok: false, error: 'Protected file unavailable' };
  }

  const reqPromise = new Promise<{
    ok: boolean;
    dataUrl?: string;
    mimeType?: string;
    fileName?: string;
    error?: string;
  }>((resolve) => {
    try {
      runner
        .withSuccessHandler((res) => {
          const parsed = (res ?? {}) as {
            ok?: boolean;
            dataUrl?: string;
            mimeType?: string;
            fileName?: string;
            error?: string;
          };
          if (parsed.ok && parsed.dataUrl) {
            protectedMemoryMap[cleanId] = {
              dataUrl: parsed.dataUrl,
              mimeType: parsed.mimeType || 'application/octet-stream',
              fileName: parsed.fileName || cleanId,
            };
            resolve({
              ok: true,
              dataUrl: parsed.dataUrl,
              mimeType: parsed.mimeType,
              fileName: parsed.fileName,
            });
          } else {
            resolve({ ok: false, error: parsed.error || 'Failed to load protected file' });
          }
        })
        .withFailureHandler((err) => {
          resolve({ ok: false, error: String(err || 'Request failed') });
        })
        .getProtectedFileDataUrl?.(cleanId, sessionId);
    } catch (e) {
      resolve({ ok: false, error: String(e) });
    }
  }).finally(() => {
    inFlightProtectedRequests.delete(cleanId);
  });

  inFlightProtectedRequests.set(cleanId, reqPromise);
  return reqPromise;
}
