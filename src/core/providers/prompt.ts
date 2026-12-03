import { resolveTargetLanguageName } from '../languages';
import type { NormalizedBBox, PageContext, TextRegion } from '../types';

export function buildImageTranslationSystemPrompt(
  targetLang: string,
  customPrompt?: string,
): string {
  const langName = resolveTargetLanguageName(targetLang);
  const extra = customPrompt?.trim() ? `\nAdditional user instructions:\n${customPrompt.trim()}` : '';
  return `You are an expert visual document, diagram, and infographic translator.
Your job is to locate every readable text block in the image and translate it accurately into ${langName} while keeping translations concise so they fit inside the original visual boxes without overflowing.

Rules:
1. Detect every meaningful text block (titles, labels, diagram nodes, annotations, callouts, chart axes, captions). Skip tiny watermarks or unreadable noise.
2. Merge multi-line text that belongs to the SAME logical label or box into a single region. Keep separate boxes/nodes as separate regions.
3. Keep well-known brand names, code identifiers, acronyms, or units natural (e.g., "HTTP", "API", "SQL", "CPU", "ms") when appropriate in ${langName}.
4. Return coordinates as [ymin, xmin, ymax, xmax] on a 0 to 1000 integer scale relative to the image height and width.
5. Estimate text alignment ("left" | "center" | "right"), approximate hex textColor (e.g., "#111827" or "#FFFFFF"), and fontWeight ("normal" | "bold").
6. Return ONLY valid JSON matching this exact schema (no markdown fences, no commentary):
{
  "regions": [
    {
      "bbox": [ymin, xmin, ymax, xmax],
      "original": "original text",
      "translated": "translated text in ${langName}",
      "align": "center",
      "textColor": "#111827",
      "fontWeight": "normal"
    }
  ]
}${extra}`;
}

export function buildImageTranslationUserPrompt(
  targetLang: string,
  context?: PageContext,
): string {
  const langName = resolveTargetLanguageName(targetLang);
  const parts: string[] = [
    `Locate all readable text regions in this image and translate them into ${langName}.`,
  ];

  if (context?.title) {
    parts.push(`Webpage title: ${context.title.slice(0, 160)}`);
  }
  if (context?.alt) {
    parts.push(`Image alt text: ${context.alt.slice(0, 200)}`);
  }
  if (context?.surroundingText) {
    parts.push(`Surrounding page context (for terminology accuracy): ${context.surroundingText.slice(0, 500)}`);
  }

  parts.push('Respond with strict JSON only.');
  return parts.join('\n');
}

export function buildSvgBatchPrompt(
  texts: string[],
  targetLang: string,
  context?: PageContext,
  customPrompt?: string,
): { system: string; user: string } {
  const langName = resolveTargetLanguageName(targetLang);
  const extra = customPrompt?.trim() ? `\nAdditional instructions: ${customPrompt.trim()}` : '';
  const system = `You are a technical diagram and SVG translator.
Translate each string in the JSON array into concise, natural ${langName}.
Preserve the exact array length and order. Keep short technical terms/acronyms natural so labels do not overflow diagram boxes.
Return ONLY a valid JSON object: {"translations": ["...", "..."]}.${extra}`;

  const ctxLines: string[] = [];
  if (context?.title) ctxLines.push(`Page title: ${context.title.slice(0, 160)}`);
  if (context?.surroundingText) {
    ctxLines.push(`Context: ${context.surroundingText.slice(0, 400)}`);
  }

  const user = `${ctxLines.length ? ctxLines.join('\n') + '\n\n' : ''}Translate these ${texts.length} labels into ${langName}:\n${JSON.stringify(texts)}`;
  return { system, user };
}

function extractJsonString(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) {
    return fenced[1].trim();
  }
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  const firstBracket = trimmed.indexOf('[');
  const lastBracket = trimmed.lastIndexOf(']');
  if (firstBracket !== -1 && lastBracket > firstBracket) {
    return trimmed.slice(firstBracket, lastBracket + 1);
  }
  return trimmed;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function normalizeBBox(rawBBox: unknown): NormalizedBBox | null {
  if (!Array.isArray(rawBBox) || rawBBox.length !== 4) return null;
  const nums = rawBBox.map((n) => Number(n));
  if (nums.some((n) => !Number.isFinite(n))) return null;

  // Auto-detect 0..1 normalized coordinates and convert to 0..1000
  const maxVal = Math.max(...nums);
  const scale = maxVal > 0 && maxVal <= 1.001 ? 1000 : 1;

  let [ymin, xmin, ymax, xmax] = nums.map((n) => clamp(Math.round(n * scale), 0, 1000));
  if (ymin > ymax) [ymin, ymax] = [ymax, ymin];
  if (xmin > xmax) [xmin, xmax] = [xmax, xmin];

  // Filter out degenerate boxes
  if (ymax - ymin < 4 || xmax - xmin < 4) return null;
  return [ymin, xmin, ymax, xmax];
}

export function parseRegionsFromLLM(rawText: string): TextRegion[] {
  const jsonText = extractJsonString(rawText);
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('模型返回结果不是合法 JSON，请尝试切换视觉定位能力更强的模型（如 Gemini 或 Qwen-VL）。');
  }

  const list = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object' && Array.isArray((parsed as { regions?: unknown }).regions)
      ? (parsed as { regions: unknown[] }).regions
      : [];

  const regions: TextRegion[] = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const bbox = normalizeBBox(rec.bbox ?? rec.box_2d);
    const translated = typeof rec.translated === 'string' ? rec.translated.trim() : '';
    const original = typeof rec.original === 'string' ? rec.original.trim() : '';

    if (!bbox || !translated) continue;

    const align =
      rec.align === 'left' || rec.align === 'center' || rec.align === 'right'
        ? rec.align
        : 'center';

    const textColor =
      typeof rec.textColor === 'string' && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(rec.textColor.trim())
        ? rec.textColor.trim()
        : undefined;

    const fontWeight = rec.fontWeight === 'bold' ? 'bold' : 'normal';

    regions.push({
      bbox,
      original,
      translated,
      align,
      textColor,
      fontWeight,
    });
  }

  return regions;
}

export function parseBatchTextsFromLLM(rawText: string, expectedCount: number): string[] {
  const jsonText = extractJsonString(rawText);
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('模型返回的 SVG 翻译 JSON 格式解析失败。');
  }

  const arr = Array.isArray(parsed)
    ? parsed
    : parsed &&
        typeof parsed === 'object' &&
        Array.isArray((parsed as { translations?: unknown }).translations)
      ? (parsed as { translations: unknown[] }).translations
      : null;

  if (!arr || arr.length !== expectedCount) {
    throw new Error(`SVG 翻译返回条目数量不匹配（期望 ${expectedCount}，实际 ${arr?.length ?? 0}）。`);
  }

  return arr.map((item) => String(item ?? '').trim());
}
