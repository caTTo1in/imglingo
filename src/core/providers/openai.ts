import type { PageContext, TextRegion, TranslationSettings } from '../types';
import {
  buildImageTranslationSystemPrompt,
  buildImageTranslationUserPrompt,
  buildSvgBatchPrompt,
  parseBatchTextsFromLLM,
  parseRegionsFromLLM,
} from './prompt';

function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.replace(/\/+$/, '');
}

function buildHeaders(settings: TranslationSettings): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (settings.apiKey.trim()) {
    headers.Authorization = `Bearer ${settings.apiKey.trim()}`;
  }
  return headers;
}

export async function translateImageOpenAI(
  dataUrl: string,
  settings: TranslationSettings,
  context?: PageContext,
): Promise<TextRegion[]> {
  const endpoint = `${normalizeBaseUrl(settings.baseUrl)}/chat/completions`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: buildHeaders(settings),
    body: JSON.stringify({
      model: settings.model,
      temperature: 0.1,
      messages: [
        {
          role: 'system',
          content: buildImageTranslationSystemPrompt(settings.targetLang, settings.customPrompt),
        },
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: buildImageTranslationUserPrompt(settings.targetLang, context),
            },
            {
              type: 'image_url',
              image_url: {
                url: dataUrl,
                detail: 'high',
              },
            },
          ],
        },
      ],
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`接口请求失败 (${response.status}): ${errText.slice(0, 240)}`);
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string | Array<{ text?: string }> } }>;
  };

  const rawContent = data.choices?.[0]?.message?.content;
  const text =
    typeof rawContent === 'string'
      ? rawContent
      : Array.isArray(rawContent)
        ? rawContent.map((part) => part.text ?? '').join('')
        : '';

  if (!text) {
    throw new Error('模型未返回有效文本内容。');
  }

  return parseRegionsFromLLM(text);
}

export async function translateTextsOpenAI(
  texts: string[],
  settings: TranslationSettings,
  context?: PageContext,
): Promise<string[]> {
  const endpoint = `${normalizeBaseUrl(settings.baseUrl)}/chat/completions`;
  const { system, user } = buildSvgBatchPrompt(
    texts,
    settings.targetLang,
    context,
    settings.customPrompt,
  );

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: buildHeaders(settings),
    body: JSON.stringify({
      model: settings.model,
      temperature: 0.1,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`接口请求失败 (${response.status}): ${errText.slice(0, 240)}`);
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };

  const content = data.choices?.[0]?.message?.content ?? '';
  return parseBatchTextsFromLLM(content, texts.length);
}
