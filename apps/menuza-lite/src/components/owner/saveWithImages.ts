import { ApiError, type ImageKind, type MenuzaApi } from '../../services/api';
import type { ImageChange } from '../ImagePicker';

/** Answers that prove nothing was saved. A lost connection or a server error proves nothing. */
const REFUSED = new Set<ApiError['code']>(['validation', 'forbidden', 'conflict', 'not_found', 'auth']);

/** Returns undefined when the picture was not touched, so that the saved one is left alone. */
type PutImage = (kind: ImageKind, change: ImageChange, savedPath: string | null) => Promise<string | null | undefined>;

/**
 * Uploads new pictures, saves the record, and only then deletes the replaced ones, so the record
 * never points at a missing file. If the save is refused, the new uploads are deleted again. After any
 * other failure they stay: the record may have been saved, and a spare file does less harm than a
 * missing picture.
 */
export async function saveWithImages<T>(api: MenuzaApi, businessId: string, save: (put: PutImage) => Promise<T>): Promise<T> {
  const added: string[] = [];
  const replaced: string[] = [];
  const removeAll = (paths: string[]) => Promise.allSettled(paths.map((path) => api.images.remove(path)));
  try {
    const result = await save(async (kind, change, savedPath) => {
      if (change === undefined) return undefined;
      const path = change && (await api.images.upload(businessId, kind, change));
      if (path) added.push(path);
      if (savedPath) replaced.push(savedPath);
      return path;
    });
    void removeAll(replaced);
    return result;
  } catch (cause) {
    if (cause instanceof ApiError && REFUSED.has(cause.code)) await removeAll(added);
    throw cause;
  }
}
