export interface ProcessedFileResult {
  fileName: string;
  fileType: string;
  fileSizeKb: number;
  fileDataUrl: string;
}

const MAX_IMAGE_DIMENSION = 1600;
const JPEG_QUALITY = 0.82;

export async function prepareFileForPreview(
  file: File
): Promise<ProcessedFileResult> {
  if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') {
    const dataUrl = await readFileAsDataUrl(file);
    return {
      fileName: file.name,
      fileType: file.type,
      fileSizeKb: Math.max(1, Math.round(file.size / 1024)),
      fileDataUrl: dataUrl,
    };
  }

  try {
    const compressedUrl = await compressImageFile(file);
    const approxBytes = Math.round((compressedUrl.length * 3) / 4);
    return {
      fileName: file.name,
      fileType: 'image/jpeg',
      fileSizeKb: Math.max(1, Math.round(approxBytes / 1024)),
      fileDataUrl: compressedUrl,
    };
  } catch {
    const fallbackUrl = await readFileAsDataUrl(file);
    return {
      fileName: file.name,
      fileType: file.type,
      fileSizeKb: Math.max(1, Math.round(file.size / 1024)),
      fileDataUrl: fallbackUrl,
    };
  }
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('File read error'));
    reader.readAsDataURL(file);
  });
}

function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        let { width, height } = img;
        if (width > MAX_IMAGE_DIMENSION || height > MAX_IMAGE_DIMENSION) {
          const ratio = Math.min(
            MAX_IMAGE_DIMENSION / width,
            MAX_IMAGE_DIMENSION / height
          );
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error('Canvas context unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const result = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
        URL.revokeObjectURL(objectUrl);
        resolve(result);
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Image load failed'));
    };
    img.src = objectUrl;
  });
}

export async function uploadFileWithProgress(
  _uploadId: string,
  _domain: string,
  _entityType: string,
  _entityId: string,
  _fileName: string,
  _mimeType: string,
  _fileDataUrl: string,
  _partitionDate?: string,
  onProgress?: (percent: number) => void
): Promise<{ fileId?: string; fileUrl?: string }> {
  onProgress?.(100);
  return {};
}
