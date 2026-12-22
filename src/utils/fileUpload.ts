import type { AttachmentItem } from '../types/common.types';

export interface PendingAttachment {
  item: AttachmentItem;
  file: File;
  previewUrl: string;
}

interface GasUploadRun {
  withSuccessHandler: (cb: (res: Record<string, unknown>) => void) => GasUploadRun;
  withFailureHandler: (cb: (err: unknown) => void) => GasUploadRun;
  uploadFileChunk?: (payload: Record<string, unknown>) => void;
  finalizeChunkedUpload?: (payload: Record<string, unknown>) => void;
  abortChunkedUpload?: (uploadId: string) => void;
}

function getGasRun(): GasUploadRun | undefined {
  const g = (globalThis as { google?: { script?: { run?: GasUploadRun } } }).google;
  return g?.script?.run;
}

export function createLocalPreviewAttachment(file: File): PendingAttachment {
  const previewUrl = file.type.startsWith('image/') ? URL.createObjectURL(file) : '';
  return {
    item: {
      id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: file.name,
      sizeBytes: file.size,
      mimeType: file.type,
      url: previewUrl,
      uploadedAt: new Date().toISOString(),
    },
    file,
    previewUrl,
  };
}

export function revokeLocalPreview(previewUrl: string): void {
  if (previewUrl && previewUrl.startsWith('blob:')) {
    try {
      URL.revokeObjectURL(previewUrl);
    } catch {
      // Ignore revoke errors
    }
  }
}

async function compressImageIfNeeded(file: File): Promise<{ blob: Blob; mimeType: string; name: string }> {
  if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') {
    return { blob: file, mimeType: file.type, name: file.name };
  }

  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      try {
        const maxDim = 1600;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          resolve({ blob: file, mimeType: file.type, name: file.name });
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        const targetMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        canvas.toBlob(
          (compressed) => {
            URL.revokeObjectURL(objectUrl);
            if (compressed) {
              // Always use Canvas-reencoded output to guarantee EXIF/GPS metadata stripping
              resolve({ blob: compressed, mimeType: targetMime, name: file.name });
            } else {
              resolve({ blob: file, mimeType: file.type, name: file.name });
            }
          },
          targetMime,
          0.82
        );
      } catch {
        URL.revokeObjectURL(objectUrl);
        resolve({ blob: file, mimeType: file.type, name: file.name });
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve({ blob: file, mimeType: file.type, name: file.name });
    };

    img.src = objectUrl;
  });
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const idx = result.indexOf(',');
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(new Error('File read failed'));
    reader.readAsDataURL(blob);
  });
}

async function computeSha256Hex(blob: Blob): Promise<string> {
  try {
    if (crypto?.subtle) {
      const buf = await blob.arrayBuffer();
      const digest = await crypto.subtle.digest('SHA-256', buf);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Fallback if subtle crypto unavailable
  }
  return '';
}

function callGasWithRetry<T>(
  invoker: (run: GasUploadRun, resolve: (val: T) => void, reject: (err: unknown) => void) => void,
  retries = 3
): Promise<T> {
  return new Promise((resolve, reject) => {
    const attempt = (n: number) => {
      const run = getGasRun();
      if (!run) {
        reject(new Error('Storage service unavailable'));
        return;
      }
      invoker(
        run,
        (val) => resolve(val),
        (err) => {
          if (n < retries) {
            setTimeout(() => attempt(n + 1), 400 * n);
          } else {
            reject(err);
          }
        }
      );
    };
    attempt(1);
  });
}

export async function uploadPendingAttachmentsOnSubmit(
  pendingList: PendingAttachment[],
  domainKey = 'complaints.evidence',
  onProgress?: (percent: number) => void,
  recordId = ''
): Promise<AttachmentItem[]> {
  if (pendingList.length === 0) return [];

  const gasAvailable = Boolean(getGasRun()?.uploadFileChunk && getGasRun()?.finalizeChunkedUpload);
  if (!gasAvailable) {
    onProgress?.(100);
    return pendingList.map((p) => p.item);
  }

  const uploadedItems: AttachmentItem[] = [];
  const CHUNK_SIZE = 180 * 1024; // 180 KB base64 chunks

  for (let fileIdx = 0; fileIdx < pendingList.length; fileIdx++) {
    const pending = pendingList[fileIdx];
    const compressed = await compressImageIfNeeded(pending.file);
    const base64 = await blobToBase64(compressed.blob);
    const checksum = await computeSha256Hex(compressed.blob);
    const uploadId = `upl-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const totalChunks = Math.max(1, Math.ceil(base64.length / CHUNK_SIZE));

    try {
      for (let chunkIndex = 0; chunkIndex < totalChunks; chunkIndex++) {
        const chunkData = base64.slice(chunkIndex * CHUNK_SIZE, (chunkIndex + 1) * CHUNK_SIZE);
        await callGasWithRetry<Record<string, unknown>>((run, res, rej) => {
          run
            .withSuccessHandler(res)
            .withFailureHandler(rej)
            .uploadFileChunk?.({
              uploadId,
              chunkIndex,
              totalChunks,
              chunkData,
            });
        });

        const fileProgress = (fileIdx + (chunkIndex + 1) / totalChunks) / pendingList.length;
        onProgress?.(Math.min(99, Math.round(fileProgress * 100)));
      }

      const finalized = await callGasWithRetry<{
        ok?: boolean;
        fileId?: string;
        sizeBytes?: number;
        mimeType?: string;
      }>((run, res, rej) => {
        run
          .withSuccessHandler(res)
          .withFailureHandler(rej)
          .finalizeChunkedUpload?.({
            uploadId,
            fileName: compressed.name,
            mimeType: compressed.mimeType,
            domainKey,
            recordId,
            category: domainKey,
            checksum,
          });
      });

      if (!finalized?.ok || !finalized.fileId) {
        throw new Error('Upload finalization failed');
      }

      uploadedItems.push({
        id: finalized.fileId,
        name: pending.item.name,
        sizeBytes: finalized.sizeBytes ?? compressed.blob.size,
        mimeType: finalized.mimeType ?? compressed.mimeType,
        url: `gas-file://${finalized.fileId}`,
        uploadedAt: new Date().toISOString(),
      });
    } catch (err) {
      try {
        getGasRun()?.abortChunkedUpload?.(uploadId);
      } catch {
        // Ignore rollback failure
      }
      throw new Error('ไม่สามารถอัปโหลดไฟล์แนบไปยังคลังจัดเก็บได้ กรุณาลองใหม่อีกครั้ง', { cause: err });
    }
  }

  onProgress?.(100);
  return uploadedItems;
}
