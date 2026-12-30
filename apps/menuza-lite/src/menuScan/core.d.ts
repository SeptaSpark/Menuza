/** The parts of the text reader that are used here. See https://github.com/naptha/tesseract.js-core. */
declare module 'tesseract.js-core/tesseract-core-simd-lstm.js' {
  export interface TessBaseAPI {
    Init(path: null, languages: string, engine: number): number;
    SetVariable(name: string, value: string): boolean;
    SetImageFile(orientation: number, angle: number): number;
    SetRectangle(left: number, top: number, width: number, height: number): void;
    FindLines(): number;
    GetGradient(): number;
    Recognize(monitor: null): number;
    GetTSVText(page: number): string;
    End(): void;
  }
  export interface TessModule {
    TessBaseAPI: new () => TessBaseAPI;
    FS: { writeFile(path: string, data: Uint8Array): void };
  }
  const start: (options: { wasmBinary?: ArrayBuffer | Uint8Array; TesseractProgress?: (percent: number) => void; print?: (text: string) => void; printErr?: (text: string) => void }) => Promise<TessModule>;
  export default start;
}
