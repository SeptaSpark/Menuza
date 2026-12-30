import { getDocument, GlobalWorkerOptions, PasswordException } from 'pdfjs-dist/legacy/build/pdf.mjs';
import jbig2Url from 'pdfjs-dist/wasm/jbig2.wasm?url';
import jpegUrl from 'pdfjs-dist/wasm/openjpeg.wasm?url';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import { ApiError } from '../services/api';
import type { PageMaker } from './pages';

GlobalWorkerOptions.workerSrc = workerUrl;

/** Scanned PDFs may need one of these to show their pictures. They come from this site like everything else. */
class OwnFiles {
  async fetch({ filename }: { filename: string }): Promise<Uint8Array> {
    const url = new Map([['jbig2.wasm', jbig2Url], ['openjpeg.wasm', jpegUrl]]).get(filename);
    if (!url) throw new Error(`${filename} is not included.`);
    return new Uint8Array(await (await fetch(url)).arrayBuffer());
  }
}

type Draw = (width: number, height: number) => { canvas: HTMLCanvasElement; context: CanvasRenderingContext2D };

export async function pdfPages(file: File, most: number, longest: number, draw: Draw): Promise<PageMaker[]> {
  const task = getDocument({ data: new Uint8Array(await file.arrayBuffer()), enableXfa: false, BinaryDataFactory: OwnFiles, useWorkerFetch: false });
  try {
    const pdf = await task.promise;
    if (pdf.numPages > most) throw new ApiError('validation', `“${file.name}” has ${pdf.numPages} pages. ${most < 1 ? 'Scan it separately.' : `Choose at most ${most}, or take photos of the pages with dishes.`}`);
    return Array.from({ length: pdf.numPages }, (_, index) => async () => {
      const page = await pdf.getPage(index + 1);
      const size = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: longest / Math.max(size.width, size.height) });
      const { canvas } = draw(viewport.width, viewport.height);
      await page.render({ canvas, viewport }).promise;
      page.cleanup();
      if (index + 1 === pdf.numPages) void task.destroy();
      return canvas;
    });
  } catch (cause) {
    void task.destroy();
    if (cause instanceof ApiError) throw cause;
    throw new ApiError('validation', cause instanceof PasswordException ? `“${file.name}” is locked with a password. Save a copy without one, or take photos of it.` : `“${file.name}” could not be opened as a PDF. Try taking photos of the card.`, { cause });
  }
}
