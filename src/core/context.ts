import type { PageContext } from './types';

function cleanText(raw: string | null | undefined, maxLen: number): string | undefined {
  if (!raw) return undefined;
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  if (!cleaned) return undefined;
  return cleaned.length > maxLen ? `${cleaned.slice(0, maxLen)}...` : cleaned;
}

/**
 * Extracts webpage title, image alt/caption, and surrounding paragraph text
 * so the translation model understands domain-specific terminology.
 */
export function extractPageContext(el: Element): PageContext {
  const title = cleanText(document.title, 160);

  let alt: string | undefined;
  if (el instanceof HTMLImageElement) {
    alt = cleanText(el.alt || el.title || el.getAttribute('aria-label'), 200);
  } else {
    alt = cleanText(
      el.getAttribute('aria-label') || el.querySelector('title')?.textContent,
      200,
    );
  }

  const figure = el.closest('figure');
  const caption = cleanText(figure?.querySelector('figcaption')?.textContent, 240);

  const surroundingParts: string[] = [];
  if (caption) surroundingParts.push(caption);

  const container = figure ?? el;
  const prev = container.previousElementSibling;
  const next = container.nextElementSibling;
  const parentHeading = container
    .closest('section, article, main, div')
    ?.querySelector('h1, h2, h3');

  const headingText = cleanText(parentHeading?.textContent, 120);
  const prevText = cleanText(prev?.textContent, 200);
  const nextText = cleanText(next?.textContent, 200);

  if (headingText) surroundingParts.push(headingText);
  if (prevText) surroundingParts.push(prevText);
  if (nextText) surroundingParts.push(nextText);

  const pageLang = cleanText(
    document.documentElement.lang ||
      document.querySelector('meta[property="og:locale"]')?.getAttribute('content'),
    24,
  );

  return {
    title,
    alt,
    surroundingText: cleanText(surroundingParts.join(' | '), 480),
    pageLang,
    url: typeof window !== 'undefined' ? window.location.href : undefined,
  };
}
