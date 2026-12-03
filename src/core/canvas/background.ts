export interface RGB {
  r: number;
  g: number;
  b: number;
}

export interface PixelRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface BackgroundAnalysis {
  rgb: RGB;
  /** Fraction (0..1) of border pixels belonging to the dominant color cluster */
  uniformity: number;
  /** True when the region sits on a multi-color photo, poster, or illustration */
  isComplex: boolean;
}

function clampInt(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

/**
 * Samples pixels along a thin ring around the perimeter of `rect` and analyzes
 * both the dominant background RGB color and whether the background is uniform
 * (diagram/slide) vs complex (photo/poster/illustration).
 */
export function analyzeBorderBackground(
  imageData: ImageData,
  rect: PixelRect,
): BackgroundAnalysis {
  const { width: imgW, height: imgH, data } = imageData;
  const x0 = clampInt(rect.x, 0, imgW - 1);
  const y0 = clampInt(rect.y, 0, imgH - 1);
  const x1 = clampInt(rect.x + rect.width, 0, imgW - 1);
  const y1 = clampInt(rect.y + rect.height, 0, imgH - 1);

  const buckets = new Map<
    string,
    { rBin: number; gBin: number; bBin: number; count: number; rSum: number; gSum: number; bSum: number }
  >();
  let totalCount = 0;

  const pushPixel = (px: number, py: number) => {
    if (px < 0 || px >= imgW || py < 0 || py >= imgH) return;
    const idx = (py * imgW + px) * 4;
    const a = data[idx + 3];
    if (a < 40) return;

    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    const rBin = r >> 4;
    const gBin = g >> 4;
    const bBin = b >> 4;

    totalCount += 1;
    const key = `${rBin},${gBin},${bBin}`;
    const entry = buckets.get(key);
    if (entry) {
      entry.count += 1;
      entry.rSum += r;
      entry.gSum += g;
      entry.bSum += b;
    } else {
      buckets.set(key, { rBin, gBin, bBin, count: 1, rSum: r, gSum: g, bSum: b });
    }
  };

  const offsets = [-2, -1, 0, 1];
  const stepX = Math.max(1, Math.floor((x1 - x0) / 48));
  const stepY = Math.max(1, Math.floor((y1 - y0) / 32));

  for (let x = x0; x <= x1; x += stepX) {
    for (const off of offsets) {
      pushPixel(x, y0 + off);
      pushPixel(x, y1 - off);
    }
  }
  for (let y = y0; y <= y1; y += stepY) {
    for (const off of offsets) {
      pushPixel(x0 + off, y);
      pushPixel(x1 - off, y);
    }
  }

  let best:
    | { rBin: number; gBin: number; bBin: number; count: number; rSum: number; gSum: number; bSum: number }
    | null = null;
  for (const entry of buckets.values()) {
    if (!best || entry.count > best.count) {
      best = entry;
    }
  }

  if (!best || best.count === 0 || totalCount === 0) {
    return { rgb: { r: 255, g: 255, b: 255 }, uniformity: 1, isComplex: false };
  }

  // Count pixels in the dominant bin or immediately adjacent bins (handles subtle gradients)
  let nearDominantCount = 0;
  for (const entry of buckets.values()) {
    if (
      Math.abs(entry.rBin - best.rBin) <= 1 &&
      Math.abs(entry.gBin - best.gBin) <= 1 &&
      Math.abs(entry.bBin - best.bBin) <= 1
    ) {
      nearDominantCount += entry.count;
    }
  }

  const uniformity = nearDominantCount / totalCount;
  return {
    rgb: {
      r: Math.round(best.rSum / best.count),
      g: Math.round(best.gSum / best.count),
      b: Math.round(best.bSum / best.count),
    },
    uniformity,
    isComplex: uniformity < 0.65,
  };
}

/**
 * Samples pixels along a thin ring around the perimeter of `rect` and returns
 * the dominant (mode-bucketed) background RGB color.
 */
export function sampleBorderBackgroundColor(
  imageData: ImageData,
  rect: PixelRect,
): RGB {
  return analyzeBorderBackground(imageData, rect).rgb;
}

export function parseHexColor(hex?: string): RGB | null {
  if (!hex) return null;
  const clean = hex.trim().replace(/^#/, '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return Number.isNaN(r) ? null : { r, g, b };
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return Number.isNaN(r) ? null : { r, g, b };
  }
  return null;
}

export function relativeLuminance({ r, g, b }: RGB): number {
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function contrastRatio(c1: RGB, c2: RGB): number {
  const l1 = relativeLuminance(c1);
  const l2 = relativeLuminance(c2);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Picks a readable foreground text color against the sampled background color.
 * Keeps the model-suggested color if its WCAG contrast ratio is sufficient (>= 3.8).
 */
export function pickReadableTextColor(bg: RGB, hintedHex?: string): string {
  const hinted = parseHexColor(hintedHex);
  if (hinted && contrastRatio(bg, hinted) >= 3.8) {
    return `rgb(${hinted.r}, ${hinted.g}, ${hinted.b})`;
  }

  const dark: RGB = { r: 17, g: 24, b: 39 }; // #111827
  const light: RGB = { r: 249, g: 250, b: 251 }; // #F9FAFB
  return contrastRatio(bg, dark) >= contrastRatio(bg, light)
    ? '#111827'
    : '#F9FAFB';
}

export function rgbToCss({ r, g, b }: RGB, alpha = 1): string {
  return alpha >= 1 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Softly erases the original text area with a slightly rounded, feathered patch
 * matching the sampled background color.
 */
export function eraseRegionOnCanvas(
  ctx: CanvasRenderingContext2D,
  rect: PixelRect,
  bg: RGB,
): void {
  const expand = Math.max(1, Math.min(3, Math.min(rect.width, rect.height) * 0.06));
  const x = rect.x - expand;
  const y = rect.y - expand;
  const w = rect.width + expand * 2;
  const h = rect.height + expand * 2;
  const radius = Math.min(6, w * 0.12, h * 0.18);

  ctx.save();
  ctx.fillStyle = rgbToCss(bg, 0.96);
  ctx.shadowColor = rgbToCss(bg, 0.85);
  ctx.shadowBlur = Math.max(2, expand * 1.5);

  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
  ctx.restore();
}

/**
 * Softly blurs the local patch of a complex illustrated/photographic background
 * and adds a frosted translucent scrim so original artwork colors remain intact
 * instead of being covered by an opaque flat color block.
 * Returns the effective scrim color to calculate readable text contrast against.
 */
export function eraseComplexRegionOnCanvas(
  ctx: CanvasRenderingContext2D,
  sourceImg: HTMLImageElement,
  drawRect: PixelRect,
  sampleRect: PixelRect,
  dominantBg: RGB,
): RGB {
  const radius = Math.min(10, drawRect.width * 0.14, drawRect.height * 0.22);
  const isLight = relativeLuminance(dominantBg) > 0.55;
  const scrimRgb: RGB = isLight
    ? { r: 255, g: 255, b: 255 }
    : { r: 15, g: 23, b: 42 };

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(drawRect.x, drawRect.y, drawRect.width, drawRect.height, radius);
  ctx.clip();

  // Draw locally blurred underlying image patch to conceal original glyphs softly
  const padSrcX = Math.max(4, sampleRect.width * 0.12);
  const padSrcY = Math.max(4, sampleRect.height * 0.15);
  const natW = sourceImg.naturalWidth || sourceImg.width;
  const natH = sourceImg.naturalHeight || sourceImg.height;
  const sx = Math.max(0, sampleRect.x - padSrcX);
  const sy = Math.max(0, sampleRect.y - padSrcY);
  const sw = Math.min(natW - sx, sampleRect.width + padSrcX * 2);
  const sh = Math.min(natH - sy, sampleRect.height + padSrcY * 2);

  if (sw > 1 && sh > 1) {
    ctx.filter = `blur(${Math.max(6, Math.min(14, Math.round(drawRect.height * 0.22)))}px)`;
    ctx.drawImage(
      sourceImg,
      sx,
      sy,
      sw,
      sh,
      drawRect.x - 6,
      drawRect.y - 6,
      drawRect.width + 12,
      drawRect.height + 12,
    );
    ctx.filter = 'none';
  }

  // Soft frosted scrim so translated text is crisp & legible
  ctx.fillStyle = rgbToCss(scrimRgb, isLight ? 0.74 : 0.62);
  ctx.fillRect(drawRect.x, drawRect.y, drawRect.width, drawRect.height);
  ctx.restore();

  return scrimRgb;
}
