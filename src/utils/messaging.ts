import type { ImageSceneKind } from '../core/imageClassifier';
import type { LocalOnnxHealth } from '../core/ocr/localServer';
import type { ImageTranslationResult, PageContext } from '../core/types';

export type BackgroundRequest =
  | {
      type: 'FETCH_IMAGE_DATA_URL';
      url: string;
    }
  | {
      type: 'TRANSLATE_IMAGE';
      dataUrl: string;
      context?: PageContext;
      forceRefresh?: boolean;
      ocrLangOverride?: string;
      pipelineOverride?: 'ocr-llm' | 'vlm';
      sceneKind?: ImageSceneKind;
    }
  | {
      type: 'TRANSLATE_SVG_TEXTS';
      texts: string[];
      context?: PageContext;
    }
  | {
      type: 'CHECK_LOCAL_OCR_HEALTH';
      serverUrl: string;
    };

export type BackgroundResponse<T = unknown> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export type ContentCommand = {
  type: 'CONTEXT_MENU_TRANSLATE_IMAGE';
  srcUrl: string;
};

export async function sendToBackground<T>(
  message: BackgroundRequest,
): Promise<T> {
  let response: BackgroundResponse<T> | undefined;
  try {
    response = (await chrome.runtime.sendMessage(message)) as
      | BackgroundResponse<T>
      | undefined;
  } catch (err) {
    const raw = err instanceof Error ? err.message : String(err);
    if (/extension context invalidated/i.test(raw)) {
      throw new Error('插件已更新或重新加载，请按 F5 刷新当前网页后重试。');
    }
    throw err;
  }

  if (!response) {
    throw new Error('无法连接到扩展后台服务，请刷新页面后重试。');
  }
  if (!response.ok) {
    throw new Error(response.error || '未知错误');
  }
  return response.data;
}

export function requestFetchImageDataUrl(url: string): Promise<string> {
  return sendToBackground<string>({
    type: 'FETCH_IMAGE_DATA_URL',
    url,
  });
}

export function requestTranslateImage(
  dataUrl: string,
  context?: PageContext,
  options?: {
    forceRefresh?: boolean;
    ocrLangOverride?: string;
    pipelineOverride?: 'ocr-llm' | 'vlm';
    sceneKind?: ImageSceneKind;
  },
): Promise<ImageTranslationResult> {
  return sendToBackground<ImageTranslationResult>({
    type: 'TRANSLATE_IMAGE',
    dataUrl,
    context,
    forceRefresh: options?.forceRefresh,
    ocrLangOverride: options?.ocrLangOverride,
    pipelineOverride: options?.pipelineOverride,
    sceneKind: options?.sceneKind,
  });
}

export function requestTranslateSvgTexts(
  texts: string[],
  context?: PageContext,
): Promise<string[]> {
  return sendToBackground<string[]>({
    type: 'TRANSLATE_SVG_TEXTS',
    texts,
    context,
  });
}

export function requestCheckLocalOcrHealth(
  serverUrl: string,
): Promise<LocalOnnxHealth> {
  return sendToBackground<LocalOnnxHealth>({
    type: 'CHECK_LOCAL_OCR_HEALTH',
    serverUrl,
  });
}
