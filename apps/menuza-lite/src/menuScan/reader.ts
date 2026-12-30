import { ApiError } from '../services/api';
import type { Grey } from './clean';
import type { ReadPage } from './readPage';
import type { FromWorker } from './worker';

export interface CardReader {
  read: (page: Grey, onProgress: (share: number) => void) => Promise<ReadPage>;
  close: () => void;
}

/** Starts the text reader. The first time, the browser downloads it. */
export function openReader(onLoading: (share: number) => void, signal: AbortSignal): Promise<CardReader> {
  if (typeof Worker === 'undefined' || typeof WebAssembly === 'undefined' || typeof DecompressionStream === 'undefined') {
    return Promise.reject(new ApiError('unknown', 'This browser is too old to read a menu card. Update it, or use a newer phone or computer.'));
  }
  const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  const close = () => worker.terminate();
  /** Waits for one answer. `stop` rejects when the owner cancels or the reader breaks. */
  const answer = <T>(accept: (message: FromWorker) => T | undefined, failure: string) => new Promise<T>((resolve, reject) => {
    const cancelled = () => {
      close();
      reject(new DOMException('Cancelled', 'AbortError'));
    };
    const fail = () => {
      signal.removeEventListener('abort', cancelled);
      close();
      reject(new ApiError('unknown', failure));
    };
    signal.addEventListener('abort', cancelled, { once: true });
    worker.onerror = fail;
    worker.onmessage = ({ data }: MessageEvent<FromWorker>) => {
      if (data.type === 'failed') return fail();
      const value = accept(data);
      if (value === undefined) return;
      signal.removeEventListener('abort', cancelled);
      resolve(value);
    };
    if (signal.aborted) cancelled();
  });
  const reader: CardReader = {
    read: (page, onProgress) => {
      const result = answer((message) => {
        if (message.type === 'reading') onProgress(message.share);
        return message.type === 'page' ? message.page : undefined;
      }, 'This page could not be read. Try a sharper picture of a smaller part of the card.');
      worker.postMessage(page, [page.data.buffer]);
      return result;
    },
    close,
  };
  return answer((message) => {
    if (message.type === 'loading') onLoading(message.share);
    return message.type === 'ready' ? reader : undefined;
  }, 'The text reader could not be loaded. Check your internet connection and try again.');
}
