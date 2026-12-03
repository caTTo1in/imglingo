import { isRtlLanguage } from '../languages';
import type { TextRegion } from '../types';
import {
  analyzeBorderBackground,
  eraseComplexRegionOnCanvas,
  eraseRegionOnCanvas,
  pickReadableTextColor,
  type PixelRect,
} from './background';
import { fitTextInBox } from './typography';

const DEFAULT_FONT_FAMILY =
  '"PingFang SC", "Microsoft YaHei", "Hiragino Sans GB", "Noto Sans CJK SC", "Noto Sans", "Segoe UI", "Noto Sans Arabic", "Noto Sans Thai", "Noto Sans Devanagari", system-ui, -apple-system, sans-serif';

export interface RenderOptions {
  /** Whether to draw the base image first (true for export, false for transparent overlay) */
  drawBaseImage?: boolean;
  /** Optional scale multiplier (e.g. window.devicePixelRatio for crisp overlay rendering) */
  dpr?: number;
}

function bboxToPixelRect(
  bbox: [number, number, number, number],
  width: number,
  height: number,
): PixelRect {
  const [ymin, xmin, ymax, xmax] = bbox;
  const x = (xmin / 1000) * width;
  const y = (ymin / 1000) * height;
  const w = Math.max(4, ((xmax - xmin) / 1000) * width);
  const h = Math.max(4, ((ymax - ymin) / 1000) * height);
  return { x, y, width: w, height: h };
}

function extractSourceImageData(sourceImg: HTMLImageElement): ImageData | null {
  try {
    const offscreen = document.createElement('canvas');
    offscreen.width = sourceImg.naturalWidth || sourceImg.width;
    offscreen.height = sourceImg.naturalHeight || sourceImg.height;
    const octx = offscreen.getContext('2d', { willReadFrequently: true });
    if (!octx || offscreen.width === 0 || offscreen.height === 0) return null;
    octx.drawImage(sourceImg, 0, 0, offscreen.width, offscreen.height);
    return octx.getImageData(0, 0, offscreen.width, offscreen.height);
  } catch {
    return null;
  }
}

/**
 * Renders translated text regions onto `targetCanvas` with sampled background
 * erasure and binary-search auto-fit typography.
 */
export function renderTranslatedRegionsOnCanvas(
  sourceImg: HTMLImageElement,
  regions: TextRegion[],
  targetCanvas: HTMLCanvasElement,
  cssWidth: number,
  cssHeight: number,
  options: RenderOptions = {},
): void {
  const dpr = options.dpr ?? (typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
  const drawBaseImage = options.drawBaseImage ?? false;

  targetCanvas.width = Math.max(1, Math.round(cssWidth * dpr));
  targetCanvas.height = Math.max(1, Math.round(cssHeight * dpr));

  const ctx = targetCanvas.getContext('2d');
  if (!ctx) return;

  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, cssWidth, cssHeight);

  if (drawBaseImage) {
    ctx.drawImage(sourceImg, 0, 0, cssWidth, cssHeight);
  }

  const sourceData = extractSourceImageData(sourceImg);
  const natW = sourceImg.naturalWidth || cssWidth;
  const natH = sourceImg.naturalHeight || cssHeight;

  for (const region of regions) {
    const drawRect = bboxToPixelRect(region.bbox, cssWidth, cssHeight);
    const sampleRect = bboxToPixelRect(region.bbox, natW, natH);

    const bgAnalysis = sourceData
      ? analyzeBorderBackground(sourceData, sampleRect)
      : { rgb: { r: 255, g: 255, b: 255 }, uniformity: 1, isComplex: false };

    // 1. Erase original text: seamless solid patch for diagrams/slides,
    //    frosted local-blur backdrop for complex posters/photos/illustrations
    const effectiveBgRgb = bgAnalysis.isComplex
      ? eraseComplexRegionOnCanvas(ctx, sourceImg, drawRect, sampleRect, bgAnalysis.rgb)
      : (eraseRegionOnCanvas(ctx, drawRect, bgAnalysis.rgb), bgAnalysis.rgb);

    // 2. Choose readable foreground color
    const fgColor = pickReadableTextColor(effectiveBgRgb, region.textColor);
    const weight = region.fontWeight === 'bold' ? '600' : '400';

    // 3. Auto-fit translated text inside the bounding box
    const fontScale =
      typeof region.fontScale === 'number' && Number.isFinite(region.fontScale)
        ? Math.max(0.5, Math.min(2.0, region.fontScale))
        : 1;

    const autoMaxFont = Math.max(12, Math.round(drawRect.height * 0.72));
    const layout = fitTextInBox(
      region.translated,
      drawRect.width,
      drawRect.height,
      (str, size) => {
        ctx.font = `${weight} ${size}px ${DEFAULT_FONT_FAMILY}`;
        return ctx.measureText(str).width;
      },
      {
        minFontSize: Math.max(8, Math.round(Math.min(drawRect.height * 0.35, 10))),
        maxFontSize: Math.max(9, Math.round(autoMaxFont * fontScale)),
      },
    );

    // 4. Draw aligned lines cleanly centered vertically (with RTL support for Arabic/Hebrew/Persian)
    ctx.font = `${weight} ${layout.fontSize}px ${DEFAULT_FONT_FAMILY}`;
    ctx.fillStyle = fgColor;
    ctx.textBaseline = 'middle';
    ctx.direction = isRtlLanguage(undefined, region.translated) ? 'rtl' : 'ltr';

    const align = region.align ?? 'center';
    ctx.textAlign = align;

    const padX = drawRect.width * 0.05;
    const anchorX =
      align === 'left'
        ? drawRect.x + padX
        : align === 'right'
          ? drawRect.x + drawRect.width - padX
          : drawRect.x + drawRect.width / 2;

    const startY =
      drawRect.y + (drawRect.height - layout.totalHeight) / 2 + layout.lineHeight / 2;

    ctx.save();
    if (bgAnalysis.isComplex) {
      ctx.shadowColor = fgColor === '#F9FAFB' ? 'rgba(0, 0, 0, 0.45)' : 'rgba(255, 255, 255, 0.45)';
      ctx.shadowBlur = 3;
      ctx.shadowOffsetY = 1;
    }
    layout.lines.forEach((line, i) => {
      ctx.fillText(line, anchorX, startY + i * layout.lineHeight);
    });
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Generates a downloadable full-resolution PNG data URL combining the original
 * image and all translated regions.
 */
export function exportTranslatedImageDataUrl(
  sourceImg: HTMLImageElement,
  regions: TextRegion[],
): string {
  const natW = sourceImg.naturalWidth || sourceImg.width;
  const natH = sourceImg.naturalHeight || sourceImg.height;
  const exportCanvas = document.createElement('canvas');

  renderTranslatedRegionsOnCanvas(sourceImg, regions, exportCanvas, natW, natH, {
    drawBaseImage: true,
    dpr: 1,
  });

  return exportCanvas.toDataURL('image/png');
}
