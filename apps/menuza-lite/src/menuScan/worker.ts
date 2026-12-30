import start from 'tesseract.js-core/tesseract-core-simd-lstm.js';
import coreUrl from 'tesseract.js-core/tesseract-core-simd-lstm.wasm?url';
import englishUrl from '@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz?url';
import tamilUrl from '@tesseract.js-data/tam/4.0.0_best_int/tam.traineddata.gz?url';
import type { Grey } from './clean';
import { createEngine, type Engine } from './engine';
import { readPage, type ReadPage } from './readPage';

/** Reading takes seconds and would freeze the page, so it runs beside it. Every file comes from this site. */
export type FromWorker =
  | { type: 'loading' | 'reading'; share: number }
  | { type: 'ready' }
  | { type: 'page'; page: ReadPage }
  | { type: 'failed'; starting: boolean };

const worker = self as unknown as { postMessage(message: FromWorker): void; onmessage: ((event: MessageEvent<Grey>) => void) | null };
const SIZES = [2_860_000, 2_950_000, 1_450_000];

async function download(url: string, onBytes: (bytes: number) => void): Promise<Uint8Array<ArrayBuffer>> {
  const response = await fetch(url);
  if (!response.ok || !response.body) throw new Error(`${url} answered ${response.status}`);
  const count = new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({
    transform(chunk, controller) {
      onBytes(chunk.length);
      controller.enqueue(chunk);
    },
  });
  const bytes = new Uint8Array(await new Response(response.body.pipeThrough(count)).arrayBuffer());
  // Some hosts unpack a .gz file on the way.
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes;
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}

async function open(): Promise<Engine> {
  const done = [0, 0, 0];
  const total = SIZES.reduce((sum, size) => sum + size);
  const [wasmBinary, eng, tam] = await Promise.all([coreUrl, englishUrl, tamilUrl].map((url, index) => download(url, (bytes) => {
    done[index] = (done[index] ?? 0) + bytes;
    worker.postMessage({ type: 'loading', share: Math.min(0.99, done.reduce((sum, size) => sum + size) / total) });
  })));
  if (!wasmBinary || !eng || !tam) throw new Error('A part of the text reader is missing.');
  const silent = () => undefined;
  return createEngine(await start({ wasmBinary, TesseractProgress: silent, print: silent, printErr: silent }), { eng, tam });
}

const engine = open();
engine.then(() => worker.postMessage({ type: 'ready' }), () => worker.postMessage({ type: 'failed', starting: true }));

worker.onmessage = ({ data }) => {
  void engine.then((ready) => {
    try {
      worker.postMessage({ type: 'page', page: readPage(data, ready, (share) => worker.postMessage({ type: 'reading', share })) });
    } catch {
      worker.postMessage({ type: 'failed', starting: false });
    }
  }, () => undefined);
};
