import type { TranslationSettings } from './types';

export type ImageSceneKind = 'diagram' | 'poster_photo';

export interface ImageVisualProfile {
  kind: ImageSceneKind;
  /** Ratio (0..1) of neighboring pixels with very small color difference */
  flatPixelRatio: number;
  /** Fraction (0..1) of pixels covered by the top 8 quantized color buckets */
  topColorCoverage: number;
  /** Ratio (0..1) of strongly saturated colorful pixels */
  colorfulRatio: number;
  reason: string;
}

const VISION_MODEL_PATTERNS = [
  /gemini/i,
  /gpt-4o/i,
  /gpt-4\.1/i,
  /gpt-5/i,
  /\bo3\b/i,
  /\bo4/i,
  /claude-3/i,
  /claude-4/i,
  /claude-sonnet/i,
  /claude-opus/i,
  /claude-haiku/i,
  /qwen.*vl/i,
  /vl\b/i,
  /-vl/i,
  /vision/i,
  /llava/i,
  /minicpm-v/i,
  /pixtral/i,
  /internvl/i,
  /glm-4v/i,
  /step-1v/i,
  /gemma-3/i,
];

/**
 * Checks whether the currently configured model supports direct multimodal
 * image input (VLM). Prevents sending images to text-only models like DeepSeek.
 */
export function isVisionCapableSettings(settings: TranslationSettings): boolean {
  if (settings.provider === 'mock') return false;
  if (settings.provider === 'gemini') return true;
  const model = settings.model.trim();
  if (!model) return false;
  return VISION_MODEL_PATTERNS.some((pattern) => pattern.test(model));
}

/**
 * Classifies raw RGBA pixel data (typically downscaled to <= 160x160) into:
 * - `'diagram'`: clean architecture diagrams, docs, charts, slides, UI screenshots
 * - `'poster_photo'`: game posters, stylized artwork, photos, colorful comics/banners
 */
export function classifyImagePixels(
  data: Uint8ClampedArray,
  width: number,
  height: number,
): ImageVisualProfile {
  const totalPixels = Math.max(1, width * height);
  const buckets = new Map<number, number>();

  let flatPairs = 0;
  let totalPairs = 0;
  let colorfulCount = 0;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const idx = (y * width + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];

      // 3-bit per channel quantization (512 bins)
      const bin = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
      buckets.set(bin, (buckets.get(bin) ?? 0) + 1);

      // Saturation check
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      if (maxC > 45 && (maxC - minC) / maxC > 0.42) {
        colorfulCount += 1;
      }

      // Check local smoothness against right and bottom neighbors
      if (x + 1 < width) {
        const rIdx = idx + 4;
        const diff =
          Math.abs(r - data[rIdx]) +
          Math.abs(g - data[rIdx + 1]) +
          Math.abs(b - data[rIdx + 2]);
        totalPairs += 1;
        if (diff <= 18) flatPairs += 1;
      }
      if (y + 1 < height) {
        const dIdx = idx + width * 4;
        const diff =
          Math.abs(r - data[dIdx]) +
          Math.abs(g - data[dIdx + 1]) +
          Math.abs(b - data[dIdx + 2]);
        totalPairs += 1;
        if (diff <= 18) flatPairs += 1;
      }
    }
  }

  const sortedCounts = Array.from(buckets.values()).sort((a, b) => b - a);
  const top8Sum = sortedCounts.slice(0, 8).reduce((sum, c) => sum + c, 0);

  const flatPixelRatio = totalPairs > 0 ? flatPairs / totalPairs : 1;
  const topColorCoverage = top8Sum / totalPixels;
  const colorfulRatio = colorfulCount / totalPixels;

  // Posters/photos have low color concentration, busy pixel textures, or rich color variety
  const isComplexVisual =
    topColorCoverage < 0.56 ||
    (flatPixelRatio < 0.58 && topColorCoverage < 0.72) ||
    (colorfulRatio > 0.45 && flatPixelRatio < 0.72);

  if (isComplexVisual) {
    return {
      kind: 'poster_photo',
      flatPixelRatio,
      topColorCoverage,
      colorfulRatio,
      reason: '检测到复杂海报/插画或照片场景',
    };
  }

  return {
    kind: 'diagram',
    flatPixelRatio,
    topColorCoverage,
    colorfulRatio,
    reason: '检测到架构图/文档/图表场景',
  };
}

/**
 * Fast (<5ms) browser-side visual pre-analysis on an already-decoded HTMLImageElement.
 */
export function analyzeImageElement(sourceImg: HTMLImageElement): ImageVisualProfile {
  try {
    const natW = sourceImg.naturalWidth || sourceImg.width;
    const natH = sourceImg.naturalHeight || sourceImg.height;
    if (natW < 4 || natH < 4) {
      return {
        kind: 'diagram',
        flatPixelRatio: 1,
        topColorCoverage: 1,
        colorfulRatio: 0,
        reason: '默认图表场景',
      };
    }

    const maxDim = 160;
    const scale = Math.min(1, maxDim / Math.max(natW, natH));
    const w = Math.max(8, Math.round(natW * scale));
    const h = Math.max(8, Math.round(natH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      return {
        kind: 'diagram',
        flatPixelRatio: 1,
        topColorCoverage: 1,
        colorfulRatio: 0,
        reason: '默认图表场景',
      };
    }

    ctx.drawImage(sourceImg, 0, 0, w, h);
    const { data } = ctx.getImageData(0, 0, w, h);
    return classifyImagePixels(data, w, h);
  } catch {
    return {
      kind: 'diagram',
      flatPixelRatio: 1,
      topColorCoverage: 1,
      colorfulRatio: 0,
      reason: '默认图表场景',
    };
  }
}

export interface RouteDecision {
  pipeline: 'ocr-llm' | 'vlm';
  routeReason: string;
}

/**
 * Chooses the optimal translation pipeline given the user's settings,
 * optional manual override, and pre-flight image visual classification.
 */
export function decideOptimalPipeline(
  settings: TranslationSettings,
  sceneKind: ImageSceneKind | undefined,
  manualOverride?: 'ocr-llm' | 'vlm',
): RouteDecision {
  if (manualOverride === 'vlm') {
    return { pipeline: 'vlm', routeReason: '手动切换 VLM' };
  }
  if (manualOverride === 'ocr-llm') {
    return { pipeline: 'ocr-llm', routeReason: '手动切换 OCR 双段' };
  }

  if (settings.pipelineMode === 'vlm') {
    return { pipeline: 'vlm', routeReason: '固定 VLM 模式' };
  }
  if (settings.pipelineMode === 'ocr-llm') {
    return { pipeline: 'ocr-llm', routeReason: '固定 OCR 双段' };
  }

  // Smart Auto-Routing ('auto'):
  // 1. Clean diagrams / docs / UI screenshots -> OCR + LLM (pixel-accurate boxes + 5-10x cheaper)
  if (sceneKind !== 'poster_photo') {
    return {
      pipeline: 'ocr-llm',
      routeReason: '识别为架构图/文档 · OCR精准双段',
    };
  }

  // 2. Complex posters / game art / photos:
  //    - If local PP-OCRv4 ONNX server is selected, it handles posters well -> keep OCR + LLM
  //    - Else if user's configured model supports Vision -> auto-upgrade to VLM for stylized/artistic fonts!
  //    - Else (text-only model like DeepSeek or Mock) -> safely stay on OCR + frosted blur erasure
  if (settings.ocrEngine === 'local-onnx') {
    return {
      pipeline: 'ocr-llm',
      routeReason: '复杂海报 · 本地 ONNX OCR',
    };
  }

  if (isVisionCapableSettings(settings)) {
    return {
      pipeline: 'vlm',
      routeReason: '识别为海报/插画 · 自动切 VLM',
    };
  }

  return {
    pipeline: 'ocr-llm',
    routeReason: '复杂海报 · 纯文本模型走 OCR',
  };
}
