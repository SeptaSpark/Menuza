import { useEffect, useRef } from 'react';
import { drawSticker, faceHeight, loadStickerFonts, type Sticker, type StickerLook, type StickerShape } from '../../utils/sticker';

const WIDTH = 720;

/** The same drawing as in the printed file. A table tent shows one of its two equal sides. */
export function StickerPreview({ sticker, look, shape }: { sticker: Sticker; look: StickerLook; shape: StickerShape }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { url, name, table } = sticker;
  const { design, theme, deep, logo } = look;
  useEffect(() => {
    let current = true;
    void loadStickerFonts(name).catch(() => undefined).then(() => {
      const context = canvas.current?.getContext('2d');
      if (current && context) drawSticker(context, { url, name, table }, { design, theme, deep, logo }, shape, WIDTH);
    });
    return () => { current = false; };
  }, [url, name, table, design, theme, deep, logo, shape]);
  return <canvas ref={canvas} className="sticker-preview" width={WIDTH} height={Math.round(WIDTH * faceHeight(shape))} role="img" aria-label={`QR code for ${name}, ${table ? `Table ${table}` : 'whole restaurant'}`} />;
}
