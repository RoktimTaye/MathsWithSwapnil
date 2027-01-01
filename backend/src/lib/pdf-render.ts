import { createCanvas, type Canvas, type SKRSContext2D } from '@napi-rs/canvas';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';

class NodeCanvasFactory {
  create(width: number, height: number) {
    const canvas = createCanvas(Math.max(1, Math.floor(width)), Math.max(1, Math.floor(height)));
    const context = canvas.getContext('2d');
    return { canvas, context };
  }

  reset(canvasAndContext: { canvas: Canvas; context: SKRSContext2D }, width: number, height: number) {
    canvasAndContext.canvas.width = Math.max(1, Math.floor(width));
    canvasAndContext.canvas.height = Math.max(1, Math.floor(height));
  }

  destroy(canvasAndContext: { canvas: Canvas; context: SKRSContext2D }) {
    canvasAndContext.canvas.width = 0;
    canvasAndContext.canvas.height = 0;
  }
}

function drawWatermark(ctx: SKRSContext2D, width: number, height: number, text: string) {
  ctx.save();
  const fontSize = Math.max(14, Math.min(22, Math.round(width / 54)));
  ctx.font = `600 ${fontSize}px sans-serif`;
  ctx.fillStyle = 'rgba(180, 20, 20, 0.14)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const textWidth = ctx.measureText(text).width;
  const stepX = Math.max(Math.ceil(textWidth + 110), Math.round(width * 0.55));
  const stepY = Math.max(fontSize * 7, 190);
  const span = Math.hypot(width, height);

  ctx.translate(width / 2, height / 2);
  ctx.rotate(-Math.PI / 6);

  let row = 0;
  for (let y = -span; y <= span; y += stepY) {
    const offset = row % 2 === 0 ? 0 : stepX / 2;
    for (let x = -span; x <= span; x += stepX) {
      ctx.fillText(text, x + offset, y);
    }
    row += 1;
  }
  ctx.restore();
}

export async function renderWatermarkedPdfPage(params: {
  pdfBytes: Uint8Array;
  pageNumber: number;
  watermarkText: string;
}): Promise<{ png: Buffer; pageCount: number }> {
  const loadingTask = pdfjsLib.getDocument({
    data: params.pdfBytes.slice(),
    useSystemFonts: true,
    disableFontFace: true,
  });

  const pdfDoc = await loadingTask.promise;
  try {
    const pageCount = pdfDoc.numPages;
    if (params.pageNumber < 1 || params.pageNumber > pageCount) {
      throw new RangeError(`Page must be between 1 and ${pageCount}`);
    }

    const page = await pdfDoc.getPage(params.pageNumber);
    const baseViewport = page.getViewport({ scale: 1.5 });
    const maxDim = Math.max(baseViewport.width, baseViewport.height);
    const scale = maxDim > 2400 ? (1.5 * 2400) / maxDim : 1.5;
    const viewport = scale === 1.5 ? baseViewport : page.getViewport({ scale });
    const factory = new NodeCanvasFactory();
    const { canvas, context } = factory.create(viewport.width, viewport.height);

    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({
      canvasContext: context as unknown as CanvasRenderingContext2D,
      viewport,
      canvas: canvas as unknown as HTMLCanvasElement,
    }).promise;

    drawWatermark(context, canvas.width, canvas.height, params.watermarkText);

    const image = canvas.toBuffer('image/webp', 85);
    factory.destroy({ canvas, context });
    return { png: image, pageCount };
  } finally {
    await loadingTask.destroy();
  }
}

export async function getPdfPageCount(pdfBytes: Uint8Array): Promise<number> {
  const loadingTask = pdfjsLib.getDocument({
    data: pdfBytes.slice(),
    useSystemFonts: true,
    disableFontFace: true,
  });
  const pdfDoc = await loadingTask.promise;
  try {
    return pdfDoc.numPages;
  } finally {
    await loadingTask.destroy();
  }
}
