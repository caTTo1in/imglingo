import type { PageContext, TextRegion, TranslationSettings } from '../types';
import {
  buildImageTranslationSystemPrompt,
  buildImageTranslationUserPrompt,
  buildSvgBatchPrompt,
  parseBatchTextsFromLLM,
  parseRegionsFromLLM,
} from './prompt';

function parseDataUrl(dataUrl: string): { mimeType: string; data: string } {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) {
    throw new Error('图片数据格式无效，需要 Base64 Data URL。');
  }
  return { mimeType: match[1], data: match[2] };
}

export async function translateImageGemini(
  dataUrl: string,
  settings: TranslationSettings,
  context?: PageContext,
): Promise<TextRegion[]> {
  const baseUrl = (settings.baseUrl || 'https://generativelanguage.googleapis.com/v1beta').replace(
    /\/+$/,
    '',
  );
  const endpoint = `${baseUrl}/models/${encodeURIComponent(settings.model)}:generateContent?key=${encodeURIComponent(settings.apiKey.trim())}`;
  const { mimeType, data } = parseDataUrl(dataUrl);

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: {
        parts: [
          {
            text: buildImageTranslationSystemPrompt(settings.targetLang, settings.customPrompt),
          },
        ],
      },
      contents: [
        {
          role: 'user',
          parts: [
            { text: buildImageTranslationUserPrompt(settings.targetLang, context) },
            {
              inlineData: {
                mimeType,
                data,
              },
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Gemini 请求失败 (${response.status}): ${errText.slice(0, 240)}`);
  }

  const payload = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };

  const text =
    payload.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';

  if (!text) {
    throw new Error('Gemini 未返回有效内容。');
  }

  return parseRegionsFromLLM(text);
}

export async function translateTextsGemini(
  texts: string[],
  settings: TranslationSettings,
  context?: PageContext,
): Promise<string[]> {
  const baseUrl = (settings.baseUrl || 'https://generativelanguage.googleapis.com/v1beta').replace(
    /\/+$/,
    '',
  );
  const endpoint = `${baseUrl}/models/${encodeURIComponent(settings.model)}:generateContent?key=${encodeURIComponent(settings.apiKey.trim())}`;
  const { system, user } = buildSvgBatchPrompt(
    texts,
    settings.targetLang,
    context,
    settings.customPrompt,
  );

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: user }] }],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Gemini 请求失败 (${response.status}): ${errText.slice(0, 240)}`);
  }

  const payload = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };

  const text =
    payload.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
  return parseBatchTextsFromLLM(text, texts.length);
}
