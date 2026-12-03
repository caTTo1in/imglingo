import type { NormalizedBBox, OcrLine } from '../types';

export interface MergedOcrBlock {
  bbox: NormalizedBBox;
  text: string;
  align: 'left' | 'center' | 'right';
  lineCount: number;
}

export interface MergeOcrOptions {
  minConfidence?: number;
  padXNorm?: number;
  padYNorm?: number;
}

const PURE_NOISE_REGEX = /^[\s.,:;'"`~!@#$%^&*()\-_=+[\]{}|\\/?<>0-9]+$/;
const NO_SPACE_SCRIPT_REGEX =
  /[\u2E80-\u9FFF\u3040-\u30FF\uAC00-\uD7AF\u0E00-\u0E7F\u0E80-\u0EFF\u1780-\u17FF\u1000-\u109F]/;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(v)));
}

function lineHeight(b: NormalizedBBox): number {
  return Math.max(1, b[2] - b[0]);
}

function lineWidth(b: NormalizedBBox): number {
  return Math.max(1, b[3] - b[1]);
}

function boxArea(b: NormalizedBBox): number {
  return lineWidth(b) * lineHeight(b);
}

function intersectionArea(a: NormalizedBBox, b: NormalizedBBox): number {
  const w = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
  const h = Math.min(a[2], b[2]) - Math.max(a[0], b[0]);
  return w > 0 && h > 0 ? w * h : 0;
}

/**
 * Detects OCR garbage / hallucinated text from complex backgrounds (e.g.
 * `| Hen CW Rs =k I`, `po`, `1H`, `Li`) while preserving legitimate short
 * labels like `API`, `DB`, `UI`, `SQL`, `缓存`.
 */
export function isLikelyOcrGarbage(text: string, confidence: number): boolean {
  const cleaned = text.trim();
  if (!cleaned) return true;
  if (PURE_NOISE_REGEX.test(cleaned)) return true;

  const hasNonLatin = NO_SPACE_SCRIPT_REGEX.test(cleaned);

  // Reject tiny 1-2 character Latin/alphanumeric fragments unless high confidence & uppercase acronym
  if (!hasNonLatin && cleaned.length <= 2) {
    const isKnownAcronym = /^(AI|DB|UI|UX|OS|IO|IP|ID|JS|TS|GO|ML|CV|QA|PR|CI|CD|OK|NO|ON|OF|IN|TO)$/i.test(
      cleaned,
    );
    if (!isKnownAcronym && confidence < 85) {
      return true;
    }
    if (!/^[A-Z]{2}$/.test(cleaned) && confidence < 88) {
      return true;
    }
  }

  // Reject 3-char Latin noise with low confidence
  if (!hasNonLatin && cleaned.length <= 3 && confidence < 62) {
    return true;
  }

  // Check symbol noise ratio (e.g. `=k | / #`)
  const symbols = (cleaned.match(/[|~`^=<>\\[\]{}_$@#%*]/g) ?? []).length;
  if (symbols >= 2 && symbols / cleaned.length > 0.12) {
    return true;
  }

  // Check if a multi-token Latin string is mostly broken 1-2 char fragments
  if (!hasNonLatin) {
    const tokens = cleaned.split(/\s+/).filter(Boolean);
    if (tokens.length >= 3) {
      const tinyTokens = tokens.filter((t) => t.replace(/[^a-zA-Z]/g, '').length <= 2).length;
      if (tinyTokens / tokens.length >= 0.6 && confidence < 78) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Rejects impossible single OCR line boxes (e.g. Tesseract hallucinating a
 * giant bounding box spanning 50%+ of a colorful poster/illustration).
 */
function isAbnormalOcrLineBox(bbox: NormalizedBBox, text: string, confidence: number): boolean {
  const h = lineHeight(bbox);
  const w = lineWidth(bbox);
  const area = w * h;

  if (h < 6 || w < 6) return true;

  // A single OCR line taller than 28% of the entire image with modest confidence is almost always a false positive
  if (h > 280 && confidence < 88) return true;
  // A single OCR line taller than 42% of the image is never a valid single text line
  if (h > 420) return true;
  // A single line covering > 22% of the full image area with noisy/short text
  if (area > 220_000 && (confidence < 82 || text.length < 30)) return true;

  return false;
}

function horizontalOverlapRatio(a: NormalizedBBox, b: NormalizedBBox): number {
  const overlap = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
  if (overlap <= 0) return 0;
  const minW = Math.min(lineWidth(a), lineWidth(b));
  return overlap / minW;
}

function canMergeLines(cluster: OcrLine[], candidate: OcrLine): boolean {
  const last = cluster[cluster.length - 1];
  const h1 = lineHeight(last.bbox);
  const h2 = lineHeight(candidate.bbox);
  const avgH = (h1 + h2) / 2;

  // Reject if font sizes differ significantly (e.g., heading vs small subtitle)
  if (Math.max(h1, h2) / Math.min(h1, h2) > 1.55) {
    return false;
  }

  // Prevent merged cluster from growing into an abnormally giant block covering > 35% of image height
  const nextYmin = Math.min(candidate.bbox[0], ...cluster.map((l) => l.bbox[0]));
  const nextYmax = Math.max(candidate.bbox[2], ...cluster.map((l) => l.bbox[2]));
  if (nextYmax - nextYmin > 360) {
    return false;
  }

  // Must sit right below the previous line
  const vGap = candidate.bbox[0] - last.bbox[2];
  if (vGap < -avgH * 0.35 || vGap > avgH * 0.68) {
    return false;
  }

  // Require strong horizontal alignment or overlap so side-by-side diagram nodes stay separate
  const overlap = horizontalOverlapRatio(last.bbox, candidate.bbox);
  const leftDiff = Math.abs(last.bbox[1] - candidate.bbox[1]);
  const center1 = (last.bbox[1] + last.bbox[3]) / 2;
  const center2 = (candidate.bbox[1] + candidate.bbox[3]) / 2;
  const centerDiff = Math.abs(center1 - center2);

  if (overlap >= 0.4) return true;
  if (overlap >= 0.15 && (leftDiff <= 22 || centerDiff <= 22)) return true;
  return false;
}

function inferAlignment(cluster: OcrLine[]): 'left' | 'center' | 'right' {
  if (cluster.length <= 1) return 'center';

  const lefts = cluster.map((l) => l.bbox[1]);
  const centers = cluster.map((l) => (l.bbox[1] + l.bbox[3]) / 2);
  const spread = (arr: number[]) => Math.max(...arr) - Math.min(...arr);

  return spread(lefts) + 6 < spread(centers) ? 'left' : 'center';
}

function joinLineTexts(lines: OcrLine[]): string {
  let out = '';
  for (let i = 0; i < lines.length; i += 1) {
    const part = lines[i].text.trim();
    if (!part) continue;
    if (!out) {
      out = part;
      continue;
    }
    const prevEnd = out[out.length - 1];
    const nextStart = part[0];
    // Join non-space scripts (CJK/Thai/Lao/Khmer) without extra spaces; join Latin with a space
    if (prevEnd === '-' && /[a-zA-Z]/.test(nextStart)) {
      out = out.slice(0, -1) + part;
    } else if (NO_SPACE_SCRIPT_REGEX.test(prevEnd) && NO_SPACE_SCRIPT_REGEX.test(nextStart)) {
      out += part;
    } else {
      out += ` ${part}`;
    }
  }
  return out;
}

/**
 * Removes strongly overlapping / nested OCR detections (e.g. tiny stray boxes
 * inside a larger valid box, keeping the higher-confidence / cleaner line).
 */
function deduplicateOverlappingLines(lines: OcrLine[]): OcrLine[] {
  const sorted = [...lines].sort((a, b) => b.confidence - a.confidence || boxArea(a.bbox) - boxArea(b.bbox));
  const kept: OcrLine[] = [];

  for (const candidate of sorted) {
    const candArea = boxArea(candidate.bbox);
    let overlapsExisting = false;
    for (const existing of kept) {
      const inter = intersectionArea(candidate.bbox, existing.bbox);
      if (inter <= 0) continue;
      const minArea = Math.min(candArea, boxArea(existing.bbox));
      if (inter / minArea > 0.55) {
        overlapsExisting = true;
        break;
      }
    }
    if (!overlapsExisting) {
      kept.push(candidate);
    }
  }
  return kept;
}

/**
 * Filters OCR noise & giant false-positive boxes, deduplicates overlaps,
 * merges vertically adjacent lines belonging to the same visual block/box,
 * and applies a small protective padding margin so edge glyphs are covered.
 */
export function filterAndMergeOcrLines(
  rawLines: OcrLine[],
  options: MergeOcrOptions = {},
): MergedOcrBlock[] {
  const minConf = options.minConfidence ?? 46;

  const valid = rawLines
    .map((line) => ({
      ...line,
      text: line.text.replace(/\s+/g, ' ').trim(),
    }))
    .filter((line) => {
      if (!line.text) return false;
      if (line.confidence < minConf) return false;
      if (isAbnormalOcrLineBox(line.bbox, line.text, line.confidence)) return false;
      if (isLikelyOcrGarbage(line.text, line.confidence)) return false;
      return true;
    });

  const deduped = deduplicateOverlappingLines(valid).sort(
    (a, b) => a.bbox[0] - b.bbox[0] || a.bbox[1] - b.bbox[1],
  );

  const clusters: OcrLine[][] = [];
  for (const line of deduped) {
    let attached = false;
    for (let i = clusters.length - 1; i >= 0; i -= 1) {
      if (canMergeLines(clusters[i], line)) {
        clusters[i].push(line);
        attached = true;
        break;
      }
    }
    if (!attached) {
      clusters.push([line]);
    }
  }

  return clusters.map((cluster) => {
    const ymin = Math.min(...cluster.map((l) => l.bbox[0]));
    const xmin = Math.min(...cluster.map((l) => l.bbox[1]));
    const ymax = Math.max(...cluster.map((l) => l.bbox[2]));
    const xmax = Math.max(...cluster.map((l) => l.bbox[3]));

    const avgH =
      cluster.reduce((sum, l) => sum + lineHeight(l.bbox), 0) / cluster.length;
    const padX = options.padXNorm ?? Math.max(6, Math.min(20, Math.round(avgH * 0.2)));
    const padY = options.padYNorm ?? Math.max(4, Math.min(14, Math.round(avgH * 0.14)));

    return {
      bbox: [
        clamp(ymin - padY, 0, 1000),
        clamp(xmin - padX, 0, 1000),
        clamp(ymax + padY, 0, 1000),
        clamp(xmax + padX, 0, 1000),
      ],
      text: joinLineTexts(cluster),
      align: inferAlignment(cluster),
      lineCount: cluster.length,
    };
  });
}
