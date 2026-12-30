import { ApiError, type ImageKind } from '../services/api';

export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const IMAGE_MAX_BYTES = 10 * 1024 * 1024;
const LONGEST_SIDE: Record<ImageKind, number> = { logo: 400, cover: 1600, item: 1000 };

export function imageFileError(file: { type: string; size: number }): string | null {
  if (!IMAGE_TYPES.includes(file.type)) return 'Choose a JPG, PNG or WebP picture.';
  if (file.size > IMAGE_MAX_BYTES) return 'This picture is larger than 10 MB. Choose a smaller one.';
  return null;
}

/**
 * Re-encodes the picture at menu size. Decoding proves it really is an image,
 * and drawing it again drops hidden data such as the location it was taken at.
 */
export async function prepareImage(file: File, kind: ImageKind): Promise<Blob> {
  const problem = imageFileError(file);
  if (problem) throw new ApiError('validation', problem);

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch (cause) {
    throw new ApiError('validation', 'This file could not be read as a picture. Try another one.', { cause });
  }
  const scale = Math.min(1, LONGEST_SIDE[kind] / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new ApiError('unknown', 'This browser could not prepare the picture.');
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const encode = (type: string) => new Promise<Blob | null>((done) => canvas.toBlob(done, type, 0.82));
  // Older Safari cannot write WebP and silently returns PNG, which is far larger than JPEG for photos.
  let blob = await encode('image/webp');
  if (blob?.type !== 'image/webp' && kind !== 'logo') {
    // JPEG has no transparency and would turn it black.
    context.globalCompositeOperation = 'destination-over';
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    blob = await encode('image/jpeg');
  }
  if (!blob) throw new ApiError('unknown', 'This browser could not prepare the picture.');
  return blob;
}

export function imageExtension(type: string): 'webp' | 'jpg' | 'png' {
  return type === 'image/webp' ? 'webp' : type === 'image/png' ? 'png' : 'jpg';
}
