import { createWorker, OEM, PSM, type Worker } from 'tesseract.js';
import type { NormalizedBBox, OcrLine } from '../../core/types';

interface OffscreenOcrRequest {
  target: 'offscreen';
  type: 'OFFSCREEN_RUN_OCR';
  dataUrl: string;
  lang: string;
}

interface OffscreenOcrResponse {
  ok: boolean;
  lines?: OcrLine[];
  error?: string;
}

let cachedWorker: Worker | null = null;
let cachedLang: string | null = null;

async function getOcrWorker(lang: string): Promise<Worker> {
  if (cachedWorker && cachedLang === lang) {
    return cachedWorker;
  }

  if (cachedWorker) {
    await cachedWorker.terminate().catch(() => {});
    cachedWorker = null;
    cachedLang = null;
  }

  const worker = await createWorker(lang, OEM.LSTM_ONLY, {
    workerBlobURL: false,
    workerPath: chrome.runtime.getURL('tesseract/worker.min.js'),
    corePath: chrome.runtime.getURL('tesseract/tesseract-core-simd-lstm.wasm.js'),
    cacheMethod: 'write',
  });

  await worker.setParameters({
    tessedit_pageseg_mode: PSM.SPARSE_TEXT,
    preserve_interword_spaces: '1',
  });

  cachedWorker = worker;
  cachedLang = lang;
  return worker;
}

function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Offscreen OCR failed to decode image'));
    img.src = dataUrl;
  });
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(v)));
}

/**
 * Creates a border-line suppressed high-contrast canvas that removes long
 * straight horizontal/vertical box borders, table gridlines, and connectors
 * (>42px runs) so Tesseract detects text inside colored diagram boxes cleanly.
 */
function buildBorderSuppressedCanvas(sourceCanvas: HTMLCanvasElement): HTMLCanvasElement {
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;
  const sCtx = sourceCanvas.getContext('2d', { willReadFrequently: true });
  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const oCtx = outCanvas.getContext('2d');
  if (!sCtx || !oCtx) return sourceCanvas;

  const srcData = sCtx.getImageData(0, 0, w, h).data;
  const dark = new Uint8Array(w * h);
  const erase = new Uint8Array(w * h);

  for (let i = 0; i < w * h; i += 1) {
    const p = i * 4;
    const luma = 0.299 * srcData[p] + 0.587 * srcData[p + 1] + 0.114 * srcData[p + 2];
    if (luma < 185) dark[i] = 1;
  }

  const hRunThreshold = Math.max(36, Math.round(w * 0.04));
  const vRunThreshold = Math.max(32, Math.round(h * 0.06));

  // Suppress long horizontal runs (top/bottom box borders & horizontal arrows)
  for (let y = 0; y < h; y += 1) {
    const rowOff = y * w;
    let run = 0;
    for (let x = 0; x <= w; x += 1) {
      if (x < w && dark[rowOff + x]) {
        run += 1;
      } else {
        if (run >= hRunThreshold) {
          for (let k = x - run; k < x; k += 1) erase[rowOff + k] = 1;
        }
        run = 0;
      }
    }
  }

  // Suppress long vertical runs (left/right box borders & vertical lines)
  for (let x = 0; x < w; x += 1) {
    let run = 0;
    for (let y = 0; y <= h; y += 1) {
      if (y < h && dark[y * w + x]) {
        run += 1;
      } else {
        if (run >= vRunThreshold) {
          for (let k = y - run; k < y; k += 1) erase[k * w + x] = 1;
        }
        run = 0;
      }
    }
  }

  const outImg = oCtx.createImageData(w, h);
  const dst = outImg.data;
  for (let i = 0; i < w * h; i += 1) {
    const p = i * 4;
    const val = dark[i] && !erase[i] ? 0 : 255;
    dst[p] = val;
    dst[p + 1] = val;
    dst[p + 2] = val;
    dst[p + 3] = 255;
  }
  oCtx.putImageData(outImg, 0, 0);
  return outCanvas;
}

interface RawWordLike {
  text?: string;
  confidence?: number;
  bbox: { x0: number; y0: number; x1: number; y1: number };
}

interface RawLineLike {
  text?: string;
  confidence?: number;
  bbox: { x0: number; y0: number; x1: number; y1: number };
  words?: RawWordLike[];
}

function extractLinesFromBlocks(
  blocks: Array<{ paragraphs?: Array<{ lines?: RawLineLike[] }> }> | null | undefined,
  workW: number,
  workH: number,
): OcrLine[] {
  const lines: OcrLine[] = [];

  for (const block of blocks ?? []) {
    for (const para of block.paragraphs ?? []) {
      for (const line of para.lines ?? []) {
        const words = (line.words ?? []).filter((w) => (w.text ?? '').trim().length > 0);
        const lineH = Math.max(8, line.bbox.y1 - line.bbox.y0);

        // Split wide horizontal gaps (e.g. two side-by-side diagram nodes on the same Y)
        if (words.length >= 2) {
          const groups: RawWordLike[][] = [[words[0]]];
          for (let i = 1; i < words.length; i += 1) {
            const prev = words[i - 1];
            const curr = words[i];
            const gap = curr.bbox.x0 - prev.bbox.x1;
            if (gap > lineH * 2.4) {
              groups.push([curr]);
            } else {
              groups[groups.length - 1].push(curr);
            }
          }

          if (groups.length > 1) {
            for (const grp of groups) {
              const text = grp.map((w) => (w.text ?? '').trim()).join(' ').trim();
              if (!text) continue;
              const x0 = Math.min(...grp.map((w) => w.bbox.x0));
              const y0 = Math.min(...grp.map((w) => w.bbox.y0));
              const x1 = Math.max(...grp.map((w) => w.bbox.x1));
              const y1 = Math.max(...grp.map((w) => w.bbox.y1));
              const avgConf =
                grp.reduce((s, w) => s + Number(w.confidence ?? line.confidence ?? 0), 0) /
                grp.length;
              lines.push({
                bbox: [
                  clamp((y0 / workH) * 1000, 0, 1000),
                  clamp((x0 / workW) * 1000, 0, 1000),
                  clamp((y1 / workH) * 1000, 0, 1000),
                  clamp((x1 / workW) * 1000, 0, 1000),
                ],
                text,
                confidence: avgConf,
              });
            }
            continue;
          }
        }

        const text = (line.text ?? '').replace(/\s+/g, ' ').trim();
        if (!text) continue;
        const { x0, y0, x1, y1 } = line.bbox;
        const bbox: NormalizedBBox = [
          clamp((y0 / workH) * 1000, 0, 1000),
          clamp((x0 / workW) * 1000, 0, 1000),
          clamp((y1 / workH) * 1000, 0, 1000),
          clamp((x1 / workW) * 1000, 0, 1000),
        ];
        lines.push({
          bbox,
          text,
          confidence: Number(line.confidence ?? 0),
        });
      }
    }
  }

  return lines;
}

async function runBrowserOcr(dataUrl: string, lang: string): Promise<OcrLine[]> {
  const img = await loadImage(dataUrl);
  const natW = img.naturalWidth || img.width;
  const natH = img.naturalHeight || img.height;
  if (natW < 4 || natH < 4) return [];

  // Upscale smaller diagrams so OCR detects crisp glyphs and bounding boxes
  const scale = natW < 900 ? Math.min(2, Math.ceil(1200 / natW)) : 1;
  const workW = Math.round(natW * scale);
  const workH = Math.round(natH * scale);

  const rawCanvas = document.createElement('canvas');
  rawCanvas.width = workW;
  rawCanvas.height = workH;
  const ctx = rawCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Failed to initialize Offscreen Canvas');
  ctx.drawImage(img, 0, 0, workW, workH);

  const worker = await getOcrWorker(lang || 'eng');

  // Pass 1: Original canvas (captures dark-background white text & regular text)
  const pass1 = await worker.recognize(rawCanvas, {}, { blocks: true });
  const lines1 = extractLinesFromBlocks(pass1.data.blocks, workW, workH);

  // Pass 2: Border-line suppressed canvas (captures text inside colored diagram boxes & tables)
  const cleanCanvas = buildBorderSuppressedCanvas(rawCanvas);
  const pass2 = await worker.recognize(cleanCanvas, {}, { blocks: true });
  const lines2 = extractLinesFromBlocks(pass2.data.blocks, workW, workH);

  // Return combined detections; downstream filterAndMergeOcrLines deduplicates by confidence
  return [...lines1, ...lines2];
}

chrome.runtime.onMessage.addListener(
  (
    message: OffscreenOcrRequest,
    _sender,
    sendResponse: (res: OffscreenOcrResponse) => void,
  ) => {
    if (!message || message.target !== 'offscreen' || message.type !== 'OFFSCREEN_RUN_OCR') {
      return;
    }

    void runBrowserOcr(message.dataUrl, message.lang)
      .then((lines) => sendResponse({ ok: true, lines }))
      .catch((err) => {
        const msg = err instanceof Error ? err.message : String(err);
        sendResponse({ ok: false, error: msg });
      });

    return true;
  },
);
