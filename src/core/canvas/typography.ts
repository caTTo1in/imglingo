export interface FittedTextLayout {
  fontSize: number;
  lineHeight: number;
  lines: string[];
  totalHeight: number;
}

export interface FitTextOptions {
  minFontSize?: number;
  maxFontSize?: number;
  lineHeightRatio?: number;
  paddingRatio?: number;
}

const NO_SPACE_CHAR_REGEX =
  /[\u2E80-\u9FFF\uF900-\uFAFF\uAC00-\uD7AF\u3040-\u30FF\u0E00-\u0E7F\u0E80-\u0EFF\u1780-\u17FF]/;

/**
 * Tokenizes multilingual text (CJK, Thai/Lao/Khmer, Latin, Cyrillic, Arabic,
 * Devanagari, etc.) using native `Intl.Segmenter` when available, with a
 * deterministic regex fallback.
 */
export function tokenizeForWrapping(text: string): string[] {
  const tokens: string[] = [];
  const paragraphs = text.split('\n');

  const segmenter =
    typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
      ? new Intl.Segmenter(undefined, { granularity: 'word' })
      : null;

  paragraphs.forEach((para, pIdx) => {
    if (pIdx > 0) tokens.push('\n');
    if (!para) return;

    if (segmenter) {
      for (const part of segmenter.segment(para)) {
        const seg = part.segment;
        if (!seg) continue;
        if (/^\s+$/.test(seg)) {
          tokens.push(' ');
        } else {
          tokens.push(seg);
        }
      }
      return;
    }

    let buffer = '';
    for (const ch of para) {
      if (NO_SPACE_CHAR_REGEX.test(ch)) {
        if (buffer) {
          tokens.push(buffer);
          buffer = '';
        }
        tokens.push(ch);
      } else if (/\s/.test(ch)) {
        if (buffer) {
          tokens.push(buffer);
          buffer = '';
        }
        tokens.push(' ');
      } else {
        buffer += ch;
      }
    }
    if (buffer) tokens.push(buffer);
  });

  return tokens;
}

/**
 * Wraps text to fit within `maxWidth` using a caller-provided text measurement function.
 */
export function wrapText(
  text: string,
  maxWidth: number,
  measureWidth: (str: string) => number,
): string[] {
  if (!text.trim()) return [];
  const safeMaxWidth = Math.max(8, maxWidth);
  const tokens = tokenizeForWrapping(text.trim());
  const lines: string[] = [];
  let current = '';

  const flush = () => {
    const trimmed = current.trimEnd();
    if (trimmed) lines.push(trimmed);
    current = '';
  };

  for (const token of tokens) {
    if (token === '\n') {
      flush();
      continue;
    }

    if (token === ' ' && !current) {
      continue;
    }

    const candidate = current + token;
    if (measureWidth(candidate) <= safeMaxWidth) {
      current = candidate;
      continue;
    }

    // Token itself does not fit on the current line
    if (current) {
      flush();
    }

    if (token === ' ') {
      continue;
    }

    // If a single long Latin token exceeds maxWidth, split character by character
    if (measureWidth(token) > safeMaxWidth && token.length > 1) {
      let chunk = '';
      for (const ch of token) {
        if (measureWidth(chunk + ch) <= safeMaxWidth) {
          chunk += ch;
        } else {
          if (chunk) lines.push(chunk);
          chunk = ch;
        }
      }
      current = chunk;
    } else {
      current = token;
    }
  }

  flush();
  return lines;
}

/**
 * Binary-searches the largest readable font size such that the wrapped text
 * fits comfortably inside `[boxWidth, boxHeight]` without overflowing.
 */
export function fitTextInBox(
  text: string,
  boxWidth: number,
  boxHeight: number,
  measureWidthAtSize: (str: string, fontSize: number) => number,
  options: FitTextOptions = {},
): FittedTextLayout {
  const lineHeightRatio = options.lineHeightRatio ?? 1.22;
  const paddingRatio = options.paddingRatio ?? 0.06;

  const availW = Math.max(10, boxWidth * (1 - paddingRatio * 2));
  const availH = Math.max(10, boxHeight * (1 - paddingRatio * 2));

  const minFont = options.minFontSize ?? 9;
  const maxFont = Math.max(
    minFont,
    Math.min(options.maxFontSize ?? 64, Math.floor(availH / lineHeightRatio)),
  );

  let lo = minFont;
  let hi = maxFont;
  let bestLayout: FittedTextLayout | null = null;

  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    const lines = wrapText(text, availW, (s) => measureWidthAtSize(s, mid));
    const lineHeight = mid * lineHeightRatio;
    const totalHeight = lines.length * lineHeight;
    const maxLineW = lines.reduce((acc, line) => Math.max(acc, measureWidthAtSize(line, mid)), 0);

    if (totalHeight <= availH + 1 && maxLineW <= availW + 1) {
      bestLayout = {
        fontSize: mid,
        lineHeight,
        lines,
        totalHeight,
      };
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }

  if (bestLayout) {
    return bestLayout;
  }

  // Fallback at minimum font size
  const fallbackLines = wrapText(text, availW, (s) => measureWidthAtSize(s, minFont));
  const fallbackLineHeight = minFont * lineHeightRatio;
  return {
    fontSize: minFont,
    lineHeight: fallbackLineHeight,
    lines: fallbackLines,
    totalHeight: fallbackLines.length * fallbackLineHeight,
  };
}
