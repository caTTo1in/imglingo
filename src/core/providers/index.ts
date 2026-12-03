import type { ImageTranslationResult, PageContext, TranslationSettings } from '../types';
import { translateImageGemini, translateTextsGemini } from './gemini';
import { translateImageMock, translateTextsMock } from './mock';
import { translateImageOpenAI, translateTextsOpenAI } from './openai';

function validateSettings(settings: TranslationSettings): void {
  if (settings.provider === 'mock') return;
  if ((settings.provider === 'openai' || settings.provider === 'gemini') && !settings.apiKey.trim()) {
    throw new Error('请先点击浏览器右上角 ImgLingo 图标，配置 API Key（或切换为体验模式 / 本地 Ollama）。');
  }
  if (!settings.model.trim()) {
    throw new Error('请先在插件设置中填写模型名称。');
  }
}

export async function translateImageWithProvider(
  dataUrl: string,
  settings: TranslationSettings,
  context?: PageContext,
): Promise<ImageTranslationResult> {
  validateSettings(settings);

  let regions;
  switch (settings.provider) {
    case 'mock':
      regions = await translateImageMock();
      break;
    case 'gemini':
      regions = await translateImageGemini(dataUrl, settings, context);
      break;
    case 'openai':
    case 'ollama':
      regions = await translateImageOpenAI(dataUrl, settings, context);
      break;
    default:
      throw new Error(`不支持的模型提供方: ${String(settings.provider)}`);
  }

  return {
    regions,
    provider: settings.provider,
    model: settings.model,
  };
}

export async function translateTextsWithProvider(
  texts: string[],
  settings: TranslationSettings,
  context?: PageContext,
): Promise<string[]> {
  validateSettings(settings);
  if (texts.length === 0) return [];

  switch (settings.provider) {
    case 'mock':
      return translateTextsMock(texts);
    case 'gemini':
      return translateTextsGemini(texts, settings, context);
    case 'openai':
    case 'ollama':
      return translateTextsOpenAI(texts, settings, context);
    default:
      throw new Error(`不支持的模型提供方: ${String(settings.provider)}`);
  }
}
