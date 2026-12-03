export interface SvgTextEntry {
  element: SVGTextElement;
  originalText: string;
  originalFontSize: string;
  originalWidth: number;
  translatedText?: string;
}

interface SvgTranslationState {
  entries: SvgTextEntry[];
  showingTranslated: boolean;
}

const svgStateMap = new WeakMap<SVGSVGElement, SvgTranslationState>();

const PURE_NUMBER_OR_SYMBOL = /^[\d\s.,:%$€£¥+\-*/=<>()[\]{}|/\\#@!?^&~`'"]+$/;

/**
 * Collects translatable `<text>` elements from an inline `<svg>`.
 * Skips pure numbers, single punctuation symbols, and hidden elements.
 */
export function collectSvgTextEntries(svg: SVGSVGElement): SvgTextEntry[] {
  const textEls = Array.from(svg.querySelectorAll('text'));
  const entries: SvgTextEntry[] = [];

  for (const el of textEls) {
    const raw = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (!raw || raw.length < 2 || PURE_NUMBER_OR_SYMBOL.test(raw)) {
      continue;
    }

    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') {
      continue;
    }

    let originalWidth = 0;
    try {
      originalWidth = el.getBBox().width;
    } catch {
      originalWidth = 0;
    }

    entries.push({
      element: el,
      originalText: raw,
      originalFontSize: el.style.fontSize || '',
      originalWidth,
    });
  }

  return entries;
}

function applyEntryText(entry: SvgTextEntry, text: string, autoFit: boolean): void {
  const el = entry.element;
  // Reset inline font-size before measuring
  el.style.fontSize = entry.originalFontSize;

  const tspans = Array.from(el.querySelectorAll('tspan'));
  if (tspans.length === 1) {
    tspans[0].textContent = text;
  } else {
    el.textContent = text;
  }

  if (!autoFit || entry.originalWidth <= 0) return;

  try {
    const newWidth = el.getBBox().width;
    // Allow up to 8% expansion before proportionally shrinking font size
    if (newWidth > entry.originalWidth * 1.08) {
      const computedSize = parseFloat(window.getComputedStyle(el).fontSize);
      if (Number.isFinite(computedSize) && computedSize > 0) {
        const ratio = (entry.originalWidth * 1.05) / newWidth;
        const scaledSize = Math.max(8, Math.floor(computedSize * ratio * 10) / 10);
        el.style.fontSize = `${scaledSize}px`;
      }
    }
  } catch {
    // getBBox can throw if SVG becomes detached
  }
}

export function applySvgTranslations(
  svg: SVGSVGElement,
  entries: SvgTextEntry[],
  translations: string[],
): void {
  entries.forEach((entry, index) => {
    const translated = translations[index] || entry.originalText;
    entry.translatedText = translated;
    applyEntryText(entry, translated, true);
  });

  svgStateMap.set(svg, {
    entries,
    showingTranslated: true,
  });
}

export function getSvgTranslationState(svg: SVGSVGElement): SvgTranslationState | undefined {
  return svgStateMap.get(svg);
}

/**
 * Losslessly toggles an inline `<svg>` between translated and original text.
 */
export function setSvgDisplayMode(svg: SVGSVGElement, showTranslated: boolean): boolean {
  const state = svgStateMap.get(svg);
  if (!state) return false;
  if (state.showingTranslated === showTranslated) return true;

  for (const entry of state.entries) {
    if (showTranslated && entry.translatedText) {
      applyEntryText(entry, entry.translatedText, true);
    } else {
      applyEntryText(entry, entry.originalText, false);
    }
  }

  state.showingTranslated = showTranslated;
  return true;
}

export function exportSvgDataUrl(svg: SVGSVGElement): string {
  const serializer = new XMLSerializer();
  const clone = svg.cloneNode(true) as SVGSVGElement;
  if (!clone.getAttribute('xmlns')) {
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  }
  const source = serializer.serializeToString(clone);
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(source)}`;
}
